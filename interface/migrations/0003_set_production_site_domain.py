from django.db import migrations


def set_production_site_domain(apps, schema_editor):
    Site = apps.get_model('sites', 'Site')
    Site.objects.update_or_create(
        pk=1,
        defaults={
            'domain': 'aria.pythonanywhere.com',
            'name': 'Aria',
        },
    )


class Migration(migrations.Migration):

    dependencies = [
        ('interface', '0002_dictionarysubmission_show_author'),
        ('sites', '0002_alter_domain_unique'),
    ]

    operations = [
        migrations.RunPython(set_production_site_domain, migrations.RunPython.noop),
    ]
