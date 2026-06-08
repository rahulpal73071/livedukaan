from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import User

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'first_name', 'last_name', 'phone', 'password', 'password2']

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({'password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2')
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.status = User.Status.PENDING
        user.role = User.Role.TEAM_MEMBER
        user.save()
        return user

class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    farm_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'full_name',
                  'phone', 'role', 'status', 'farm', 'farm_name', 'profile_photo',
                  'date_joined', 'last_login']
        read_only_fields = ['id', 'date_joined', 'last_login']

    def get_farm_name(self, obj):
        return obj.farm.farm_name if obj.farm else None

class UserMiniSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    class Meta:
        model = User
        fields = ['id', 'username', 'full_name', 'role', 'phone']

class PromoteUserSerializer(serializers.Serializer):
    farm_id = serializers.UUIDField()

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField()
    new_password = serializers.CharField(validators=[validate_password])
