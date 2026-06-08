from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'email', 'full_name', 'role', 'status', 'farm', 'date_joined']
    list_filter = ['role', 'status', 'farm']
    search_fields = ['username', 'email', 'first_name', 'last_name']
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Live Dukaan', {'fields': ('role', 'status', 'farm', 'phone', 'profile_photo')}),
    )
    actions = ['approve_users', 'reject_users']

    def approve_users(self, request, queryset):
        queryset.update(status=User.Status.APPROVED)
    approve_users.short_description = 'Approve selected users'

    def reject_users(self, request, queryset):
        queryset.update(status=User.Status.REJECTED)
    reject_users.short_description = 'Reject selected users'
