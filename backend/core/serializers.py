from rest_framework import serializers
from .models import Notification, AuditLog, GlobalSettings

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'type', 'title', 'body', 'is_read', 'created_at']
        read_only_fields = ['id', 'created_at']

class AuditLogSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    class Meta:
        model = AuditLog
        fields = ['id', 'user', 'user_name', 'action', 'entity_type', 'entity_id',
                  'old_value', 'new_value', 'notes', 'created_at']

    def get_user_name(self, obj):
        return obj.user.full_name if obj.user else 'System'

class GlobalSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = GlobalSettings
        fields = ['id', 'key', 'value', 'updated_by', 'updated_at']
        read_only_fields = ['id', 'updated_by', 'updated_at']
