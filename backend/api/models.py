from django.db import models
from django.contrib.auth.models import User


class TestResult(models.Model):
    """
    Stores one completed typing test.
    user identifies the authenticated user (login required).
    """
    user         = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    session_key  = models.CharField(max_length=64, db_index=True, null=True, blank=True)  # Fallback for anonymous
    wpm          = models.IntegerField()
    accuracy     = models.IntegerField()          # 0-100
    difficulty   = models.CharField(max_length=10)
    time_limit   = models.IntegerField()          # seconds
    correct_words = models.IntegerField(default=0)
    error_words   = models.IntegerField(default=0)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        if self.user:
            return f"{self.user.username} | {self.wpm} WPM | {self.accuracy}% acc"
        return f"{(self.session_key or 'anon')[:8]} | {self.wpm} WPM | {self.accuracy}% acc"


class MistakeLog(models.Model):
    """
    Every word the user typed INCORRECTLY gets one row.
    typed_as   = what the user actually typed
    target     = what the word should have been
    count      = how many times this exact mistake occurred (upserted)
    """
    user        = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    session_key = models.CharField(max_length=64, db_index=True, null=True, blank=True)  # Fallback for anonymous
    target      = models.CharField(max_length=100)
    typed_as    = models.CharField(max_length=100)
    count       = models.IntegerField(default=1)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        # Use constraints instead of unique_together to handle nullable fields properly
        constraints = [
            models.UniqueConstraint(
                fields=["user", "target", "typed_as"],
                condition=models.Q(user__isnull=False),
                name="unique_user_mistake",
            ),
            models.UniqueConstraint(
                fields=["session_key", "target", "typed_as"],
                condition=models.Q(session_key__isnull=False),
                name="unique_session_mistake",
            ),
        ]
        ordering = ["-count"]

    def __str__(self):
        if self.user:
            return f"{self.user.username}: {self.target} -> {self.typed_as} (×{self.count})"
        return f"{(self.session_key or 'anon')[:8]}: {self.target} -> {self.typed_as} (×{self.count})"
