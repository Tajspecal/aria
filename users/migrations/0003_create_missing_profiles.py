from django.conf import settings
from django.db import migrations


def create_missing_profiles(apps, schema_editor):
    Profile = apps.get_model('users', 'Profile')
    User = apps.get_model(*settings.AUTH_USER_MODEL.split('.'))
    database = schema_editor.connection.alias
    missing_user_ids = User.objects.using(database).filter(
        profile__isnull=True,
    ).values_list('pk', flat=True)
    Profile.objects.using(database).bulk_create(
        [Profile(user_id=user_id) for user_id in missing_user_ids],
        batch_size=500,
    )


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0002_alter_profile_country_code'),
    ]

    operations = [
        migrations.RunPython(
            create_missing_profiles,
            migrations.RunPython.noop,
        ),
    ]
