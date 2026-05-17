from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import TestResult, MistakeLog
from django.contrib.auth.models import User


class TestResultSerializer(serializers.ModelSerializer):
    class Meta:
        model  = TestResult
        fields = ["id", "wpm", "accuracy", "difficulty", "time_limit",
                  "correct_words", "error_words", "created_at"]
        read_only_fields = ["id", "created_at"]


class MistakeLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = MistakeLog
        fields = ["target", "typed_as", "count", "updated_at"]


class UserRegistrationSerializer(serializers.ModelSerializer):
    """User registration serializer"""
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password_confirm']

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match")
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)
        return user


class UserLoginSerializer(serializers.Serializer):
    """User login serializer"""
    email = serializers.EmailField()
    password = serializers.CharField()

    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')

        if email and password:
            try:
                # Find user by email first
                from django.contrib.auth.models import User
                user_obj = User.objects.get(email=email)
                # Then authenticate with username
                user = authenticate(request=self.context.get('request'),
                                  username=user_obj.username, password=password)
            except User.DoesNotExist:
                user = None
            
            if not user:
                raise serializers.ValidationError('Invalid credentials')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled')
            attrs['user'] = user
            return attrs
        else:
            raise serializers.ValidationError('Must include email and password')


class SaveResultInputSerializer(serializers.Serializer):
    """Validates the POST /api/results/ body."""
    wpm           = serializers.IntegerField(min_value=0)
    accuracy      = serializers.IntegerField(min_value=0, max_value=100)
    difficulty    = serializers.ChoiceField(choices=["easy", "medium", "hard"])
    time_limit    = serializers.IntegerField(min_value=1)
    correct_words = serializers.IntegerField(min_value=0, default=0)
    error_words   = serializers.IntegerField(min_value=0, default=0)
    # list of {"target": "word", "typed_as": "wrond"} objects
    mistakes      = serializers.ListField(
        child=serializers.DictField(child=serializers.CharField()),
        required=False,
        default=list,
    )
