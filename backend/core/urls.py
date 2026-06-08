from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (NotificationViewSet, AuditLogViewSet, GlobalSettingsView,
                    AdminDashboardView, ManagerDashboardView, AnalyticsView)

router = DefaultRouter()
router.register('notifications', NotificationViewSet, basename='notifications')
router.register('audit-logs', AuditLogViewSet, basename='audit-logs')

urlpatterns = [
    path('', include(router.urls)),
    path('settings/', GlobalSettingsView.as_view(), name='global-settings'),
    path('dashboard/admin/', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('dashboard/manager/', ManagerDashboardView.as_view(), name='manager-dashboard'),
    path('analytics/', AnalyticsView.as_view(), name='analytics'),
]
