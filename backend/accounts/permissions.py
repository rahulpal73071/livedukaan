from rest_framework.permissions import BasePermission
from .models import User

class IsApproved(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_approved

class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == User.Role.ADMIN and request.user.is_approved

class IsAdminOrManager(BasePermission):
    def has_permission(self, request, view):
        return (request.user.is_authenticated and
                request.user.role in [User.Role.ADMIN, User.Role.MANAGER] and
                request.user.is_approved)

class IsAdminOrManagerOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if not (request.user.is_authenticated and request.user.is_approved):
            return False
        if request.method in ['GET', 'HEAD', 'OPTIONS']:
            return True
        return request.user.role in [User.Role.ADMIN, User.Role.MANAGER]
