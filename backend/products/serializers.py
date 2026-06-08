from rest_framework import serializers
from .models import Category, Product, InventoryLog
from accounts.serializers import UserMiniSerializer
from farms.serializers import FarmSerializer

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'description', 'active_status', 'created_at']
        read_only_fields = ['id', 'created_at']

class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    farm_name = serializers.CharField(source='farm.farm_name', read_only=True)
    manager_name = serializers.SerializerMethodField()
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'image', 'category', 'category_name', 'farm', 'farm_name',
                  'manager', 'manager_name', 'quantity', 'unit', 'market_rate', 'actual_rate',
                  'description', 'active_status', 'low_stock_threshold', 'is_low_stock',
                  'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_manager_name(self, obj):
        return obj.manager.full_name if obj.manager else None

class RestockSerializer(serializers.Serializer):
    quantity = serializers.FloatField(min_value=0.01)
    notes = serializers.CharField(required=False, allow_blank=True)

class InventoryLogSerializer(serializers.ModelSerializer):
    performed_by_name = serializers.SerializerMethodField()
    product_name = serializers.CharField(source='product.name', read_only=True)

    class Meta:
        model = InventoryLog
        fields = ['id', 'product', 'product_name', 'action_type', 'quantity_change',
                  'quantity_after', 'performed_by', 'performed_by_name', 'notes', 'created_at']

    def get_performed_by_name(self, obj):
        return obj.performed_by.full_name if obj.performed_by else None
