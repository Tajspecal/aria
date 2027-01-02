from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('lessons', '0003_lesson_source_editor'),
    ]

    operations = [
        migrations.RenameField(
            model_name='lessoncontent',
            old_name='source',
            new_name='legacy_source',
        ),
        migrations.AlterField(
            model_name='lessoncontent',
            name='legacy_source',
            field=models.TextField(
                blank=True,
                editable=False,
                verbose_name='Старый исходный код',
            ),
        ),
        migrations.AddField(
            model_name='lessoncontent',
            name='visual_overrides',
            field=models.JSONField(
                blank=True,
                default=dict,
                verbose_name='Визуальные изменения',
            ),
        ),
    ]
