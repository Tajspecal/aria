from django.db import models


class LessonContent(models.Model):
    lesson_number = models.PositiveSmallIntegerField(
        unique=True,
        choices=[(number, f'Урок {number}') for number in range(1, 21)],
        verbose_name='Урок',
    )
    legacy_content = models.TextField(
        blank=True,
        editable=False,
        verbose_name='Старый текст',
    )
    legacy_source = models.TextField(
        blank=True,
        editable=False,
        verbose_name='Старый исходный код',
    )
    visual_overrides = models.JSONField(
        blank=True,
        default=dict,
        verbose_name='Визуальные изменения',
    )
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Изменено')

    class Meta:
        ordering = ('lesson_number',)
        verbose_name = 'текст урока'
        verbose_name_plural = 'тексты уроков'

    def __str__(self):
        return self.get_lesson_number_display()
