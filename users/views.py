from django.contrib.auth import authenticate, login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.shortcuts import redirect, render
from django.utils.http import url_has_allowed_host_and_scheme

from .forms import RegistrationForm


def welcome(request):
    if request.user.is_authenticated:
        return redirect('app')
    return render(request, 'users/auth.html', {'screen': 'welcome'})


def register_view(request):
    if request.user.is_authenticated:
        return redirect('app')

    form = RegistrationForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user, backend='django.contrib.auth.backends.ModelBackend')
        return redirect('learn')

    return render(request, 'users/auth.html', {'screen': 'register', 'form': form})


def login_view(request):
    if request.user.is_authenticated:
        return redirect('app')

    error = None
    if request.method == 'POST':
        login_id = request.POST.get('login_id', '').strip()
        password = request.POST.get('password', '')
        username = login_id
        if '@' in login_id:
            username = User.objects.filter(email__iexact=login_id).values_list(
                'username', flat=True
            ).first()

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            next_url = request.POST.get('next') or request.GET.get('next')
            if next_url and url_has_allowed_host_and_scheme(
                next_url,
                allowed_hosts={request.get_host()},
                require_https=request.is_secure(),
            ):
                return redirect(next_url)
            return redirect('app')
        error = 'Логин/Email или пароль указаны неверно.'

    return render(request, 'users/auth.html', {'screen': 'login', 'error': error})


def forgot_view(request):
    return render(
        request,
        'users/auth.html',
        {'screen': 'forgot', 'sent': request.method == 'POST'},
    )


@login_required
def learn_view(request):
    languages = [
        ('sgh', 'Shughni — Шугнанский'),
        ('yai', 'Yaghnobi — Ягнобский'),
        ('tg', 'Tajik — Тоҷикӣ'),
        ('fa', 'Persian — فارسی'),
        ('rush', 'Rushani — Рушанский'),
        ('wbl', 'Wakhi — Ваханский'),
    ]
    countries = [
        ('TJ', 'Таджикистан'), ('IR', 'Иран'), ('AF', 'Афганистан'),
        ('RU', 'Россия'), ('UZ', 'Узбекистан'), ('KG', 'Кыргызстан'),
        ('KZ', 'Казахстан'), ('TR', 'Турция'), ('DE', 'Германия'),
        ('US', 'США'), ('OTHER', 'Другая'),
    ]

    error = None
    if request.method == 'POST':
        language = request.POST.get('language', '')
        country = request.POST.get('country', '')
        if language not in {code for code, _ in languages}:
            error = 'Выберите язык.'
        elif country not in {code for code, _ in countries}:
            error = 'Выберите страну.'
        else:
            request.session['learning_language'] = language
            request.session['country'] = country
            return redirect('app')

    return render(
        request,
        'users/auth.html',
        {
            'screen': 'learn',
            'languages': languages,
            'countries': countries,
            'error': error,
            'selected_language': request.POST.get('language', 'sgh'),
            'selected_country': request.POST.get('country', 'TJ'),
        },
    )


@login_required
def app_view(request):
    language_codes = {
        'tg': 'tgk',
        'fa': 'fas',
        'rush': 'rut',
    }
    active_course = request.session.get('learning_language', 'sgh')
    active_course_iso = language_codes.get(active_course, active_course)
    return render(
        request,
        'users/app.html',
        {'active_course_iso': active_course_iso},
    )
