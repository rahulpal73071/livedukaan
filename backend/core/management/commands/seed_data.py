from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from products.models import Category
from core.models import GlobalSettings

User = get_user_model()

DEFAULT_CATEGORIES = ['Seed', 'Fertilizers', 'Trap', 'Mulching', 'Pesticides', 'Miscellaneous']

class Command(BaseCommand):
    help = 'Seed default data for Live Dukaan'

    def handle(self, *args, **kwargs):
        # Create admin user
        if not User.objects.filter(username='admin').exists():
            admin = User.objects.create_superuser(
                username='admin',
                email='admin@tcagro.com',
                password='TCAgro@12345',
                first_name='Admin',
                last_name='TCAgro')
            admin.role = User.Role.ADMIN
            admin.status = User.Status.APPROVED
            admin.save()
            self.stdout.write(self.style.SUCCESS('Admin user created: admin / TCAgro@12345'))

        # Create default categories
        for cat_name in DEFAULT_CATEGORIES:
            Category.objects.get_or_create(name=cat_name, defaults={'description': f'Default {cat_name} category'})
        self.stdout.write(self.style.SUCCESS(f'Created {len(DEFAULT_CATEGORIES)} default categories'))

        # Global settings
        GlobalSettings.objects.get_or_create(key='GLOBAL_SALES_ENABLED', defaults={'value': 'true'})
        self.stdout.write(self.style.SUCCESS('Global settings initialized'))
        self.stdout.write(self.style.SUCCESS('✅ Live Dukaan seed data complete!'))
