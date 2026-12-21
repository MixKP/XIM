---
title: "Django 5.x Best Practices (ORM Zero N+1, Service Layer, Security & Safe Migrations)"
category: framework
tags: [framework, django, python, orm, migrations, security, rest, backend]
summary: "Comprehensive idiomatic Django 5.x guide covering thin views & service layer, select_related/prefetch_related zero N+1, transaction.atomic/F()/Q()/select_for_update, forms/DRF serializers & CSRF/XSS/cookies, custom AUTH_USER_MODEL, reversible migrations, env settings, and pytest-django isolation."
isCore: false
patterns:
  - patternName: "Thin Views, Explicit Service Layer & URL Namespace Discipline"
    classification: Django Idiom
    problemSignals:
      [
        "fat Django view or model save() overriding business workflows and external HTTP calls",
        "hardcoded URL paths in Django templates instead of namespaced reverse url tag",
      ]
    whenToUse: "Keep Django views (FBVs or focused CBVs) thin—validating input, calling a dedicated domain service function, and returning a response—and declare `app_name` namespaces using `reverse()` / `{% url 'orders:detail' order.id %}` everywhere."
    stopRule: "Avoid hiding side effects (sending emails, billing calls) inside Django `post_save` signals where control flow becomes invisible—call service functions explicitly."
  - patternName: "ORM Query Optimization: select_related / prefetch_related (Zero Template N+1 Queries)"
    classification: Django Idiom
    problemSignals:
      [
        "Django ORM N+1 query inside template loop accessing foreign key or many-to-many",
        "loading full model rows with all() just to count() or check exists()",
      ]
    whenToUse: "Eager-load `ForeignKey`/`OneToOneField` joins with `.select_related(...)` and reverse/`ManyToManyField` relations with `.prefetch_related(...)`, use `.exists()` / `.count()` instead of `len(qs)` or `if qs:`, and narrow wide tables via `.only(...)` / `.values(...)`."
    stopRule: "Verify query counts on critical views with `assertNumQueries` in tests rather than guessing."
  - patternName: "Atomic Transactions (transaction.atomic), select_for_update() & F() / Q() Expressions"
    classification: Django Idiom
    problemSignals:
      [
        "Django read-modify-write race condition on stock count instead of F() expression",
        "partial database writes failing halfway without transaction.atomic()",
      ]
    whenToUse: "Perform atomic column updates in SQL with `F('stock') - qty`, compose complex filters with `Q(...)`, wrap multi-model invariants in `with transaction.atomic():` + `.select_for_update()`, and defer side effects (emails, queue dispatch) via `transaction.on_commit(...)`."
    stopRule: "Never execute external HTTP calls inside `transaction.atomic()`—trigger them in `transaction.on_commit(...)` or a background task."
  - patternName: "Validated Forms / Serializers & Built-In CSRF, XSS, Clickjacking & Secure Cookie Guards"
    classification: Django Idiom
    problemSignals:
      [
        "disabling Django @csrf_exempt or marking untrusted text |safe causing XSS",
        "bypassing Django Form or DRF Serializer to write request.POST directly to Model",
      ]
    whenToUse: "Validate every input via Django `Form`/`ModelForm` (explicit `fields = [...]`, never `fields = '__all__'` on untrusted forms) or DRF `Serializer`, keep `CsrfViewMiddleware` and auto-escaping templates active (never `|safe` / `mark_safe` on user strings), and enable `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, and `SECURE_SSL_REDIRECT` in production."
    stopRule: "Never use `Model.objects.raw()` or `.extra()` with string interpolation—use ORM QuerySets or parameterized `%s` placeholders."
  - patternName: "Custom AUTH_USER_MODEL From Day 0 & Object-Level Permission Checks"
    classification: Django Idiom
    problemSignals:
      [
        "using default django.contrib.auth.User then getting stuck migrating later",
        "missing object-level ownership check allowing IDOR access to another user's record",
      ]
    whenToUse: "Define a custom `AbstractUser` / `AbstractBaseUser` and set `AUTH_USER_MODEL` before running the very first migration, reference `settings.AUTH_USER_MODEL` in foreign keys, and enforce both `@login_required`/permissions and queryset ownership filtering (`Order.objects.filter(owner=request.user)`)."
    stopRule: "Never trust a client-supplied `user_id` field in POST data when `request.user` is the authenticated actor."
  - patternName: "Reversible Zero-Downtime Migrations (Separate Schema & Data RunPython Steps)"
    classification: Django Idiom
    problemSignals:
      [
        "mixing schema ALTER and heavy data backfill inside one irreversible Django migration",
        "importing live Model directly inside RunPython instead of apps.get_model",
      ]
    whenToUse: "Keep schema migrations and `RunPython(forwards, reverse_code=backwards)` data migrations in separate steps, always fetch historical models via `apps.get_model('orders', 'Order')` inside `RunPython`, and use Expand-Contract (nullable-first) for zero-downtime deploys."
    stopRule: "Never edit an already-applied migration in shared branches—create a new forward migration."
  - patternName: "Environment-Driven Settings (DEBUG=False, ALLOWED_HOSTS) & Safe Media/Static Storage"
    classification: Django Idiom
    problemSignals:
      [
        "hardcoded Django SECRET_KEY or DEBUG = True committed to repository",
        "serving user-uploaded MEDIA files directly from Django runserver or public unvalidated path",
      ]
    whenToUse: "Load `SECRET_KEY`, `DATABASE_URL`, `DEBUG` (default `False`), and `ALLOWED_HOSTS` strictly from environment variables, serve static assets via WhiteNoise/CDN (`collectstatic`), and store user uploads in private object storage (S3) with validated MIME/size checks."
    stopRule: "Never deploy `DEBUG = True` or `ALLOWED_HOSTS = ['*']` in production."
  - patternName: "Fast Isolated pytest-django / TestCase Suites & Factory Fixtures"
    classification: Django Idiom
    problemSignals:
      [
        "brittle JSON fixtures shared across every Django test breaking on schema changes",
        "slow TransactionTestCase used everywhere instead of fast TestCase or pytest-django",
      ]
    whenToUse: "Use fast transaction-wrapped `TestCase` / `pytest-django` tests with explicit factory builders (`factory_boy` or typed helper functions), assert query budgets with `assertNumQueries`, and reserve `TransactionTestCase` strictly for testing `on_commit` / concurrency locks."
    stopRule: "Avoid testing Django framework internals—test your views, permissions, service invariants, and query budgets."
---

# Django 5.x Best Practices

Grounded in the complete Django curriculum (projects/apps, URLs, views, models, ORM CRUD, templates, static files, admin) and production Django 5.x engineering standards. Idiomatic Django keeps **views thin, ORM queries N+1-free, security middleware intact, and migrations reversible**.

## 1. Thin Views, Service Layer & URL Namespaces

- Keep views focused on HTTP parsing/response and delegate domain rules to plain Python service functions (avoid hidden side effects inside `post_save` signals).
- Always declare `app_name = "orders"` in `urls.py` and reference routes via `reverse("orders:detail", args=[order.id])` or `{% url 'orders:detail' order.id %}`.

## 2. ORM Zero N+1 (`select_related` & `prefetch_related`)

```python
orders = (
    Order.objects.filter(owner=request.user)
    .select_related("customer")
    .prefetch_related("items")
    .order_by("-created_at")[:50]
)
```

- Use `.exists()` and `.count()` rather than `if queryset:` or `len(queryset)`.

## 3. `transaction.atomic()`, `F()`, `Q()` & `on_commit`

```python
with transaction.atomic():
    updated = Product.objects.filter(pk=product_id, stock__gte=qty).update(
        stock=F("stock") - qty
    )
    if updated == 0:
        raise InsufficientStockError(product_id)
    transaction.on_commit(lambda: enqueue_order_receipt(order_id))
```

## 4. Forms, Serializers & Built-In Security

- Always define explicit `fields = [...]` on `ModelForm` / DRF `Serializer` (never `'__all__'`).
- Keep CSRF middleware and template auto-escaping active—never apply `|safe` or `mark_safe` to untrusted user input.

## 5. Custom `AUTH_USER_MODEL` & Object-Level Authorization

- Set `AUTH_USER_MODEL = "accounts.User"` before the first migration and always scope querysets by `owner=request.user` to prevent IDOR.

## 6. Reversible Migrations (`RunPython` + `apps.get_model`)

- Separate schema migrations from data migrations, provide `reverse_code` on `RunPython`, and load historical models via `apps.get_model(...)` rather than direct imports.

## 7. Env-Driven Settings & Production Static/Media

- Load `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS`, and DB credentials from environment variables; serve static files via WhiteNoise/CDN and store user media in private object storage.

## 8. Fast `pytest-django` / `TestCase` Isolation

- Use explicit factory helpers + `assertNumQueries` instead of brittle global JSON fixtures.
