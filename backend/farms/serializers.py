from rest_framework import serializers
from .models import Farm
from accounts.serializers import UserMiniSerializer

class FarmSerializer(serializers.ModelSerializer):
    manager_detail = UserMiniSerializer(source='manager', read_only=True)
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Farm
        fields = ['id', 'farm_name', 'location', 'nearest_city', 'area',
                  'manager', 'manager_detail', 'member_count',
                  'active_status', 'sales_enabled', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_member_count(self, obj):
        return obj.members.filter(status='APPROVED').count()
