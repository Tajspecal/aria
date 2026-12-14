from django.contrib import admin

from .models import Channel, ChannelPost


class ChannelPostInline(admin.TabularInline):
    model = ChannelPost
    fields = ('sender', 'text', 'views', 'published_at', 'is_published')
    readonly_fields = ('published_at',)
    extra = 1


@admin.register(Channel)
class ChannelAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'handle',
        'language',
        'country_code',
        'administrator',
        'subscriber_count',
        'verified',
        'is_active',
    )
    list_filter = ('language', 'country_code', 'verified', 'is_active')
    search_fields = ('id', 'name', 'handle', 'administrator__username')
    list_editable = ('verified', 'is_active')
    fieldsets = (
        ('Основное', {
            'fields': (
                'id',
                'name',
                'handle',
                'language',
                'country_code',
                'initial',
                'administrator',
            ),
        }),
        ('Описание', {
            'fields': (
                'description_ru',
                'description_tg',
                'description_en',
                'description_fa',
            ),
        }),
        ('Оформление и статус', {
            'fields': (
                'gradient',
                'verified',
                'online',
                'unread',
                'subscriber_count',
                'sort_order',
                'is_active',
            ),
        }),
    )
    readonly_fields = ('id',)
    inlines = (ChannelPostInline,)


@admin.register(ChannelPost)
class ChannelPostAdmin(admin.ModelAdmin):
    list_display = ('channel', 'sender', 'published_at', 'views', 'is_published')
    list_filter = ('channel', 'is_published', 'published_at')
    search_fields = ('post_id', 'channel__name', 'sender', 'text')
    readonly_fields = ('post_id',)
    fields = (
        'channel',
        'post_id',
        'sender',
        'text',
        'views',
        'published_at',
        'is_published',
    )
