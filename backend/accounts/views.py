from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .models import User
from .serializers import (RegisterSerializer, UserSerializer, UserMiniSerializer,
                          PromoteUserSerializer, ChangePasswordSerializer)
from .permissions import IsAdmin, IsApproved
from farms.models import Farm
from core.utils import create_notification, create_audit_log

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        # Notify admins
        admins = User.objects.filter(role=User.Role.ADMIN, status=User.Status.APPROVED)
        for admin in admins:
            create_notification(admin, 'USER_APPROVAL',
                f'New registration: {user.full_name}',
                f'User {user.username} has registered and is awaiting approval.')
        return Response({'message': 'Registration successful. Awaiting admin approval.'}, status=status.HTTP_201_CREATED)

class LoginView(generics.GenericAPIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        if not user:
            return Response({'error': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        if user.status == User.Status.PENDING:
            return Response({'error': 'Your account is pending approval.', 'status': 'PENDING_APPROVAL'}, status=status.HTTP_403_FORBIDDEN)
        if user.status == User.Status.REJECTED:
            return Response({'error': 'Your account has been rejected.'}, status=status.HTTP_403_FORBIDDEN)
        refresh = RefreshToken.for_user(user)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data
        })

class LogoutView(generics.GenericAPIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({'message': 'Logged out successfully.'})
        except Exception:
            return Response({'error': 'Invalid token.'}, status=status.HTTP_400_BAD_REQUEST)

class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

class ChangePasswordView(generics.GenericAPIView):
    serializer_class = ChangePasswordSerializer
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response({'error': 'Old password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response({'message': 'Password changed successfully.'})

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-date_joined')
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ['role', 'status', 'farm']
    search_fields = ['username', 'email', 'first_name', 'last_name', 'phone']

    @action(detail=False, methods=['get'])
    def pending(self, request):
        users = User.objects.filter(status=User.Status.PENDING).order_by('-date_joined')
        serializer = self.get_serializer(users, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def approve(self, request, pk=None):
        user = self.get_object()
        user.status = User.Status.APPROVED
        user.save()
        create_audit_log(request.user, 'APPROVE_USER', 'User', user.id)
        create_notification(user, 'USER_APPROVAL', 'Account Approved',
            'Your Live Dukaan account has been approved. You can now log in.')
        return Response({'message': f'{user.username} approved.'})

    @action(detail=True, methods=['patch'])
    def reject(self, request, pk=None):
        user = self.get_object()
        user.status = User.Status.REJECTED
        user.save()
        create_audit_log(request.user, 'REJECT_USER', 'User', user.id)
        return Response({'message': f'{user.username} rejected.'})

    @action(detail=True, methods=['patch'])
    def promote(self, request, pk=None):
        user = self.get_object()
        serializer = PromoteUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            farm = Farm.objects.get(id=serializer.validated_data['farm_id'])
        except Farm.DoesNotExist:
            return Response({'error': 'Farm not found.'}, status=status.HTTP_404_NOT_FOUND)
        old_role = user.role
        user.role = User.Role.MANAGER
        user.farm = farm
        user.save()
        farm.manager = user
        farm.save()
        create_audit_log(request.user, 'PROMOTE_USER', 'User', user.id,
                        {'role': old_role}, {'role': user.role, 'farm': str(farm.id)})
        return Response({'message': f'{user.username} promoted to Manager of {farm.farm_name}.'})

    @action(detail=True, methods=['patch'])
    def demote(self, request, pk=None):
        user = self.get_object()
        user.role = User.Role.TEAM_MEMBER
        user.farm = None
        user.save()
        return Response({'message': f'{user.username} demoted to Team Member.'})
