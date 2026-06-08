from django.contrib import admin
from .models import Category, Product, InventoryLog

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'active_status', 'created_at']
    list_filter = ['active_status']

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'farm', 'quantity', 'unit', 'actual_rate', 'active_status']
    list_filter = ['category', 'farm', 'active_status']
    search_fields = ['name', 'description']

@admin.register(InventoryLog)
class InventoryLogAdmin(admin.ModelAdmin):
    list_display = ['product', 'action_type', 'quantity_change', 'quantity_after', 'performed_by', 'created_at']
    list_filter = ['action_type']
    readonly_fields = ['created_at']
