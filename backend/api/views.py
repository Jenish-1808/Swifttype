"""
views.py — All API endpoints
─────────────────────────────
GET  /api/words/          → return word list (optionally AI-themed)
POST /api/results/        → save test result + mistake log
GET  /api/history/        → user's past results
GET  /api/mistakes/       → user's most frequent mistakes
POST /api/ai/feedback/    → GPT feedback for latest result
POST /api/ai/wordset/     → GPT-generated themed word list
"""

from django.db import transaction
from django.db.models import Sum
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from .models import TestResult, MistakeLog
from django.contrib.auth.models import User
from .serializers import (
    TestResultSerializer, 
    MistakeLogSerializer, 
    SaveResultInputSerializer,
    UserRegistrationSerializer,
    UserLoginSerializer
)
from .ai_service import (
    get_word_list,
    get_practice_word_list,
    get_ai_feedback,
    get_ai_word_set,
    get_exam_pack,
    extract_words_from_paste,
)


def _get_or_create_session(request):
    """
    Use Django's session framework as a lightweight anonymous user identifier.
    No login required — session key is stored in the browser cookie.
    """
    if not request.session.session_key:
        request.session.create()
    return request.session.session_key


def _get_user_or_session(request):
    """
    Get authenticated user if available, otherwise fall back to session.
    Returns (user, session_key) where one will be None.
    """
    if request.user and request.user.is_authenticated:
        return request.user, None
    else:
        return None, _get_or_create_session(request)


# ══════════════════════════════════════════════════════════════════════════════
# AUTHENTICATION VIEWS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    """
    POST /api/auth/register/
    Body: { username, email, password, password_confirm }
    Returns: user data and JWT tokens
    """
    serializer = UserRegistrationSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    user = serializer.save()
    refresh = RefreshToken.for_user(user)
    
    return Response({
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
        },
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    """
    POST /api/auth/login/
    Body: { email, password }
    Returns: user data and JWT tokens
    """
    serializer = UserLoginSerializer(data=request.data, context={'request': request})
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    user = serializer.validated_data['user']
    refresh = RefreshToken.for_user(user)
    
    return Response({
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
        },
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([AllowAny])
def logout(request):
    """
    POST /api/auth/logout/
    Body: { refresh }
    Blacklists the refresh token. Works even without auth header.
    """
    try:
        refresh_token = request.data.get("refresh")
        if refresh_token:
            token = RefreshToken(refresh_token)
            try:
                token.blacklist()
            except AttributeError:
                # token_blacklist app not installed — skip silently
                pass
        return Response({"message": "Successfully logged out"}, status=status.HTTP_200_OK)
    except Exception:
        # Even if blacklist fails, client should still clear tokens
        return Response({"message": "Logged out"}, status=status.HTTP_200_OK)


# ══════════════════════════════════════════════════════════════════════════════
# 1. WORDS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([AllowAny])
def get_words(request):
    """
    GET /api/words/?difficulty=medium&count=80&practice=true

    If practice=true, frequent mistake words are injected into the word list
    so the user gets targeted repetition automatically.
    """
    difficulty = request.GET.get("difficulty", "medium")
    category   = request.GET.get("category", "other")
    count      = min(int(request.GET.get("count", 80)), 200)
    practice   = request.GET.get("practice", "false").lower() == "true"
    adaptive   = request.GET.get("adaptive", "false").lower() == "true"
    exam       = request.GET.get("exam", "false").lower() == "true"

    if exam:
        words = get_exam_pack(difficulty, count, category)
    elif practice or adaptive:
        user, session_key = _get_user_or_session(request)
        # Aggregate by target so one word with many typo variants still ranks high
        if user:
            frequent_rows = (
                MistakeLog.objects.filter(user=user)
                .values("target")
                .annotate(total=Sum("count"))
                .order_by("-total")[:30]
            )
        else:
            frequent_rows = (
                MistakeLog.objects.filter(session_key=session_key)
                .values("target")
                .annotate(total=Sum("count"))
                .order_by("-total")[:30]
            )
        frequent = [r["target"] for r in frequent_rows if r.get("target")]
        words = get_practice_word_list(difficulty, count, frequent, category)
    else:
        words = get_word_list(difficulty, count, category)

    return Response({"words": words})


# ══════════════════════════════════════════════════════════════════════════════
# 2. SAVE RESULT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
def save_result(request):
    """
    POST /api/results/
    Body: { wpm, accuracy, difficulty, time_limit, correct_words, error_words,
            mistakes: [{ target, typed_as }] }

    Saves the result AND upserts the mistake log.
    Returns the saved result + AI feedback.
    """
    serializer = SaveResultInputSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data        = serializer.validated_data
    user, session_key = _get_user_or_session(request)
    mistakes    = data.pop("mistakes", [])

    with transaction.atomic():
        # Save test result
        if user:
            result = TestResult.objects.create(
                user          = user,
                wpm           = data["wpm"],
                accuracy      = data["accuracy"],
                difficulty    = data["difficulty"],
                time_limit    = data["time_limit"],
                correct_words = data["correct_words"],
                error_words   = data["error_words"],
            )
        else:
            result = TestResult.objects.create(
                session_key   = session_key,
                wpm           = data["wpm"],
                accuracy      = data["accuracy"],
                difficulty    = data["difficulty"],
                time_limit    = data["time_limit"],
                correct_words = data["correct_words"],
                error_words   = data["error_words"],
            )

        # Upsert mistake counts
        for mistake in mistakes:
            target   = mistake.get("target", "").strip()
            typed_as = mistake.get("typed_as", "").strip()
            if not target or not typed_as or target == typed_as:
                continue
            
            if user:
                obj, created = MistakeLog.objects.get_or_create(
                    user        = user,
                    target      = target,
                    typed_as    = typed_as,
                )
            else:
                obj, created = MistakeLog.objects.get_or_create(
                    session_key = session_key,
                    target      = target,
                    typed_as    = typed_as,
                )
            
            if not created:
                obj.count += 1
                obj.save()

    # Fetch recent history for AI context
    if user:
        history = list(
            TestResult.objects
            .filter(user=user)
            .order_by("-created_at")[:10]
            .values("wpm", "accuracy", "difficulty")
        )
        all_mistakes = list(
            MistakeLog.objects
            .filter(user=user)
            .order_by("-count")[:20]
            .values("target", "typed_as", "count")
        )
    else:
        history = list(
            TestResult.objects
            .filter(session_key=session_key)
            .order_by("-created_at")[:10]
            .values("wpm", "accuracy", "difficulty")
        )
        all_mistakes = list(
            MistakeLog.objects
            .filter(session_key=session_key)
            .order_by("-count")[:20]
            .values("target", "typed_as", "count")
        )

    # Get AI feedback (all_mistakes = session history; mistakes = this test only)
    feedback = get_ai_feedback(
        wpm                 = data["wpm"],
        accuracy            = data["accuracy"],
        difficulty          = data["difficulty"],
        mistakes            = all_mistakes,
        history             = history,
        time_limit          = data["time_limit"],
        mistakes_this_run   = mistakes,
    )

    return Response({
        "result":   TestResultSerializer(result).data,
        "feedback": feedback,
    }, status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# 3. HISTORY
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([AllowAny])
def get_history(request):
    """
    GET /api/history/?limit=20
    Returns this user's past test results (most recent first).
    """
    user, session_key = _get_user_or_session(request)
    limit = min(int(request.GET.get("limit", 20)), 100)
    
    if user:
        results = TestResult.objects.filter(user=user)[:limit]
    else:
        results = TestResult.objects.filter(session_key=session_key)[:limit]
    
    return Response({"history": TestResultSerializer(results, many=True).data})


# ══════════════════════════════════════════════════════════════════════════════
# 4. MISTAKES
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([AllowAny])
def get_mistakes(request):
    """
    GET /api/mistakes/?limit=20
    Returns the user's most frequent mistake words, sorted by count descending.
    This powers the "your weak spots" panel on the frontend.
    """
    user, session_key = _get_user_or_session(request)
    limit = min(int(request.GET.get("limit", 20)), 50)
    
    if user:
        mistakes = MistakeLog.objects.filter(user=user)[:limit]
    else:
        mistakes = MistakeLog.objects.filter(session_key=session_key)[:limit]
    
    return Response({"mistakes": MistakeLogSerializer(mistakes, many=True).data})


# ══════════════════════════════════════════════════════════════════════════════
# 5. AI FEEDBACK (standalone)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
def ai_feedback(request):
    """
    POST /api/ai/feedback/
    Body: { wpm, accuracy, difficulty, mistakes[] }
    Returns GPT feedback without saving a result.
    """
    user, session_key = _get_user_or_session(request)
    
    if user:
        history = list(
            TestResult.objects
            .filter(user=user)
            .order_by("-created_at")[:5]
            .values("wpm", "accuracy")
        )
    else:
        history = list(
            TestResult.objects
            .filter(session_key=session_key)
            .order_by("-created_at")[:5]
            .values("wpm", "accuracy")
        )
    
    body_mistakes = request.data.get("mistakes", [])
    if not isinstance(body_mistakes, list):
        body_mistakes = []
    
    feedback = get_ai_feedback(
        wpm               = request.data.get("wpm", 0),
        accuracy          = request.data.get("accuracy", 100),
        difficulty        = request.data.get("difficulty", "medium"),
        mistakes          = body_mistakes,
        history           = history,
        time_limit        = request.data.get("time_limit", 60),
        mistakes_this_run = body_mistakes,
    )
    return Response({"feedback": feedback})


# ══════════════════════════════════════════════════════════════════════════════
# 6. AI EXTRACT WORDS FROM PASTE
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
def ai_extract_words(request):
    """
    POST /api/ai/extract-words/
    Body: { text, count }
    Returns unique practice words extracted from user-pasted text (AI-assisted when available).
    """
    text  = str(request.data.get("text", "")).strip()
    count = min(int(request.data.get("count", 80)), 200)
    if not text:
        return Response({"error": "text required"}, status=status.HTTP_400_BAD_REQUEST)
    words = extract_words_from_paste(text, count)
    return Response({"words": words})


# ══════════════════════════════════════════════════════════════════════════════
# 7. AI WORD SET
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
def ai_word_set(request):
    """
    POST /api/ai/wordset/
    Body: { theme, difficulty, count }
    Returns a GPT-generated word list for a given theme.
    """
    theme      = request.data.get("theme", "general")
    difficulty = request.data.get("difficulty", "medium")
    count      = min(int(request.data.get("count", 80)), 200)
    words      = get_ai_word_set(theme, difficulty, count)
    return Response({"words": words})


# ══════════════════════════════════════════════════════════════════════════════
# 8. LEADERBOARD
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([AllowAny])
def leaderboard(request):
    """
    GET /api/leaderboard/?difficulty=medium&limit=10
    Returns top WPM scores. Shows username for authenticated users.
    """
    difficulty = request.GET.get("difficulty", "medium")
    limit      = min(int(request.GET.get("limit", 10)), 50)
    top = (
        TestResult.objects
        .filter(difficulty=difficulty)
        .select_related("user")
        .order_by("-wpm")[:limit]
    )
    entries = []
    for r in top:
        entry = {
            "wpm": r.wpm,
            "accuracy": r.accuracy,
            "difficulty": r.difficulty,
            "created_at": r.created_at,
            "username": r.user.username if r.user else "Guest",
        }
        entries.append(entry)
    return Response({"leaderboard": entries})
