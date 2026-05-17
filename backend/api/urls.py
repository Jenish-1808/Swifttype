from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    # Authentication endpoints
    path("auth/register/",       views.register,        name="register"),
    path("auth/login/",          views.login,           name="login"),
    path("auth/logout/",         views.logout,          name="logout"),
    path("auth/token/refresh/",  TokenRefreshView.as_view(), name="token-refresh"),

    # Main API endpoints
    path("words/",               views.get_words,       name="get-words"),
    path("results/",             views.save_result,     name="save-result"),
    path("history/",             views.get_history,     name="get-history"),
    path("mistakes/",            views.get_mistakes,    name="get-mistakes"),
    path("ai/feedback/",         views.ai_feedback,     name="ai-feedback"),
    path("ai/extract-words/",    views.ai_extract_words, name="ai-extract-words"),
    path("ai/wordset/",          views.ai_word_set,     name="ai-wordset"),
    path("leaderboard/",         views.leaderboard,     name="leaderboard"),
]
