from django.contrib import admin
from django.http import Http404, HttpResponseForbidden, HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.utils.html import format_html

from .models import LessonContent


@admin.register(LessonContent)
class LessonContentAdmin(admin.ModelAdmin):
    list_display = ('lesson_number', 'visual_editor_link', 'change_status', 'updated_at')
    list_display_links = ('lesson_number',)
    ordering = ('lesson_number',)
    fields = ('lesson_number', 'visual_overrides', 'updated_at')
    readonly_fields = ('visual_overrides', 'updated_at')

    def get_urls(self):
        custom_urls = [
            path(
                'visual-editor/',
                self.admin_site.admin_view(self.visual_editor_view),
                name='lessons_lessoncontent_visual_editor',
            ),
        ]
        return custom_urls + super().get_urls()

    def change_view(self, request, object_id, form_url='', extra_context=None):
        if not self.has_change_permission(request):
            return HttpResponseForbidden()
        lesson = self.get_object(request, object_id)
        if lesson is None:
            raise Http404
        url = reverse('admin:lessons_lessoncontent_visual_editor')
        return HttpResponseRedirect(f'{url}?lesson={lesson.lesson_number}')

    def visual_editor_view(self, request):
        if not self.has_change_permission(request):
            return HttpResponseForbidden()
        try:
            lesson_number = int(request.GET.get('lesson', '1'))
        except ValueError:
            raise Http404 from None
        lesson = LessonContent.objects.filter(
            lesson_number=lesson_number,
        ).first()
        if lesson is None:
            raise Http404

        lessons = [
            {
                'number': item.lesson_number,
                'label': str(item),
                'url': (
                    f"{reverse(f'shughni_lesson_{item.lesson_number}')}"
                    '?visual_editor=1'
                ),
            }
            for item in LessonContent.objects.all()
        ]
        return TemplateResponse(
            request,
            'admin/lessons/lessoncontent/visual_editor.html',
            {
                **self.admin_site.each_context(request),
                'title': 'Визуальный редактор уроков',
                'lesson_number': lesson.lesson_number,
                'lesson_label': str(lesson),
                'lessons': lessons,
                'preview_url': next(
                    item['url']
                    for item in lessons
                    if item['number'] == lesson.lesson_number
                ),
                'changelist_url': reverse(
                    'admin:lessons_lessoncontent_changelist'
                ),
            },
        )

    @admin.display(description='Визуальный редактор')
    def visual_editor_link(self, obj):
        url = reverse('admin:lessons_lessoncontent_visual_editor')
        return format_html(
            '<a href="{}?lesson={}">Редактировать визуально</a>',
            url,
            obj.lesson_number,
        )

    @admin.display(description='Состояние')
    def change_status(self, obj):
        if obj.visual_overrides:
            return 'Есть визуальные правки'
        if obj.legacy_source:
            return 'Есть старые правки'
        return 'Исходный урок'
