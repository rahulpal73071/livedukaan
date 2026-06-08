from django.contrib import admin
from .models import Farm

@admin.register(Farm)
class FarmAdmin(admin.ModelAdmin):
    list_display = ['farm_name', 'nearest_city', 'manager', 'active_status', 'sales_enabled', 'created_at']
    list_filter = ['active_status', 'sales_enabled', 'nearest_city']
    search_fields = ['farm_name', 'location', 'nearest_city']
