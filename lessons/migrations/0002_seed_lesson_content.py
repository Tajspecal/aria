from django.db import migrations


def create_lesson_content_rows(apps, schema_editor):
    LessonContent = apps.get_model('lessons', 'LessonContent')
    LessonContent.objects.using(schema_editor.connection.alias).bulk_create(
        [
            LessonContent(lesson_number=lesson_number)
            for lesson_number in range(1, 21)
        ]
    )


class Migration(migrations.Migration):
    dependencies = [
        ('lessons', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(
            create_lesson_content_rows,
            migrations.RunPython.noop,
        ),
    ]
