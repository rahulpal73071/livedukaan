import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models

class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = 'ADMIN', 'Admin'
        MANAGER = 'MANAGER', 'Manager'
        TEAM_MEMBER = 'TEAM_MEMBER', 'Team Member'

    class Status(models.TextChoices):
        PENDING = 'PENDING_APPROVAL', 'Pending Approval'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.TEAM_MEMBER)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    farm = models.ForeignKey('farms.Farm', null=True, blank=True, on_delete=models.SET_NULL, related_name='members')
    phone = models.CharField(max_length=15, blank=True)
    profile_photo = models.ImageField(upload_to='profiles/', null=True, blank=True)

    class Meta:
        db_table = 'users'

    def __str__(self):
        return f"{self.username} ({self.role})"

    @property
    def is_approved(self):
        return self.status == self.Status.APPROVED

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip() or self.username
