from rest_framework import generics, viewsets, status
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db.models import Sum, Count, F, Q
from django.utils import timezone
from datetime import timedelta
from accounts.permissions import IsAdmin, IsAdminOrManager, IsApproved
from accounts.models import User
from farms.models import Farm
from products.models import Product
from buyers.models import Buyer
from orders.models import Order
from deliveries.models import Delivery
from .models import Notification, AuditLog, GlobalSettings
from .serializers import NotificationSerializer, AuditLogSerializer, GlobalSettingsSerializer

class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsApproved]
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=False, methods=['patch'])
    def read_all(self, request):
        self.get_queryset().update(is_read=True)
        return Response({'message': 'All notifications marked as read.'})

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({'count': count})

    @action(detail=True, methods=['patch'])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save()
        return Response(NotificationSerializer(notif).data)

class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related('user').all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ['action', 'entity_type', 'user']
    search_fields = ['action', 'entity_type', 'entity_id']

class GlobalSettingsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        settings = GlobalSettings.objects.all()
        return Response(GlobalSettingsSerializer(settings, many=True).data)

    def patch(self, request):
        key = request.data.get('key')
        value = request.data.get('value')
        if not key or value is None:
            return Response({'error': 'key and value required.'}, status=status.HTTP_400_BAD_REQUEST)
        setting, _ = GlobalSettings.objects.get_or_create(key=key, defaults={'value': str(value)})
        setting.value = str(value)
        setting.updated_by = request.user
        setting.save()
        return Response(GlobalSettingsSerializer(setting).data)

class AdminDashboardView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        now = timezone.now()
        month_start = now.replace(day=1, hour=0, minute=0, second=0)
        return Response({
            'total_farms': Farm.objects.count(),
            'active_farms': Farm.objects.filter(active_status=True).count(),
            'total_products': Product.objects.count(),
            'total_members': User.objects.filter(role=User.Role.TEAM_MEMBER, status=User.Status.APPROVED).count(),
            'total_managers': User.objects.filter(role=User.Role.MANAGER, status=User.Status.APPROVED).count(),
            'pending_users': User.objects.filter(status=User.Status.PENDING).count(),
            'total_orders': Order.objects.count(),
            'total_buyers': Buyer.objects.count(),
            'total_sales': str(Order.objects.filter(order_status=Order.OrderStatus.COMPLETED).aggregate(t=Sum('total_amount'))['t'] or 0),
            'pending_deliveries': Delivery.objects.exclude(status=Delivery.Status.DELIVERED).count(),
            'pending_payments': Order.objects.filter(payment_status__in=['PENDING', 'PARTIAL']).count(),
            'monthly_sales': str(Order.objects.filter(created_at__gte=month_start).aggregate(t=Sum('total_amount'))['t'] or 0),
            'recent_orders': list(Order.objects.select_related('buyer', 'product').order_by('-created_at')[:5].values('id', 'buyer__name', 'product__name', 'order_status', 'payment_status', 'total_amount', 'created_at')),
        })

class ManagerDashboardView(APIView):
    permission_classes = [IsAdminOrManager]

    def get(self, request):
        farm = request.user.farm
        if not farm:
            return Response({'error': 'No farm assigned.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            'farm_name': farm.farm_name,
            'total_products': Product.objects.filter(farm=farm).count(),
            'low_stock_products': Product.objects.filter(farm=farm, quantity__lte=F('low_stock_threshold')).count(),
            'farm_orders': Order.objects.filter(farm=farm).count(),
            'farm_sales': str(Order.objects.filter(farm=farm, order_status=Order.OrderStatus.COMPLETED).aggregate(t=Sum('total_amount'))['t'] or 0),
            'pending_deliveries': Delivery.objects.filter(order__farm=farm).exclude(status=Delivery.Status.DELIVERED).count(),
            'sales_enabled': farm.sales_enabled,
        })

class AnalyticsView(APIView):
    permission_classes = [IsAdminOrManager]

    def get(self, request):
        user = request.user
        now = timezone.now()
        qs = Order.objects.all()
        if user.role == User.Role.MANAGER:
            qs = qs.filter(farm=user.farm)

        # Daily (last 7 days)
        daily = []
        for i in range(7):
            day = now.date() - timedelta(days=i)
            amt = qs.filter(created_at__date=day).aggregate(t=Sum('total_amount'))['t'] or 0
            cnt = qs.filter(created_at__date=day).count()
            daily.append({'date': str(day), 'amount': str(amt), 'count': cnt})

        # Monthly (last 6 months)
        monthly = []
        for i in range(6):
            m = (now.replace(day=1) - timedelta(days=i*30)).replace(day=1)
            amt = qs.filter(created_at__year=m.year, created_at__month=m.month).aggregate(t=Sum('total_amount'))['t'] or 0
            cnt = qs.filter(created_at__year=m.year, created_at__month=m.month).count()
            monthly.append({'month': m.strftime('%b %Y'), 'amount': str(amt), 'count': cnt})

        top_products = list(qs.values('product__name').annotate(
            total=Sum('total_amount'), orders=Count('id')).order_by('-total')[:5])
        top_buyers = list(qs.values('buyer__name', 'buyer__phone').annotate(
            total=Sum('total_amount'), orders=Count('id')).order_by('-total')[:5])

        sales_by_farm = []
        if user.role == User.Role.ADMIN:
            sales_by_farm = list(Order.objects.values('farm__farm_name').annotate(
                total=Sum('total_amount'), orders=Count('id')).order_by('-total'))

        low_stock = list(Product.objects.filter(
            quantity__lte=F('low_stock_threshold')).values('id', 'name', 'quantity', 'unit', 'low_stock_threshold', 'farm__farm_name'))

        return Response({
            'daily_sales': daily,
            'monthly_sales': monthly,
            'top_products': top_products,
            'top_buyers': top_buyers,
            'sales_by_farm': sales_by_farm,
            'low_stock_products': low_stock,
        })
