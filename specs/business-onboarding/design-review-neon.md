# Ревью: specs/business-onboarding/design.md

Автор ревью: Gemini 4 Neon, 12 декабря 2026.

Ревью [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md) относительно [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md), [product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md), [GLOSSARY.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/GLOSSARY.md) и текущей кодовой базы.

---

## Сильные стороны

- **Чёткое разделение детерминированного кода и LLM:** вынесение `InvestigationHarness` (allowlist инструментов, case-scoped доступ, сверка скрининга) и `ScoringEngine` (подсчёт баллов и порогов без вызовов LLM) в TypeScript закрывает ключевые требования по воспроизводимости и zero-LLM пересчёту ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L66-L70)).
- **Снапшоты и неизменяемость истории:** сохранение `template_snapshot`, `enabled_tools_snapshot`, `recorded_findings` в `investigation_runs`, отдельная таблица `case_decisions` и append-only `run_tool_executions` хорошо соответствуют требованиям аудита ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L190-L200)).
- **Соответствие фактическому стеку репо:** в отличие от старого драфта [technical-stack.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/docs/architecture/technical-stack.md#L37), документ корректно опирается на уже установленные `@langchain/core`, `@langchain/openrouter`, `@langfuse/*`, Zod 4, NestJS 12 + Fastify и React 19 ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L370)).
- **Обоснованный отказ от преждевременного RAG/pgvector** для 5–20-страничных UK filings ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L383)).

---

## Критичные проблемы (блокеры реализации и безопасности)

### 1. Отсутствуют ключевые контракты `RecordedFindings` и `JsonPredicate` + ошибка в логике `Insufficient evidence`
- `RecordedFindings` и `JsonPredicate` — центральный интерфейс между агентом, `RuleCompilerService`, `ScoringEngine` и `Evaluations`, но в документе нет даже их базовой схемы ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L100-L101)). Неясно, как описываются даты для проверки границ (например, `11` vs `12` календарных месяцев на `reviewDate` из [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L63)), несоответствия с единицами/датами, цепочки косвенного владения и `possibleMatch` vs `confirmedMatch`.
- В [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L69) указано только 3 исхода правила: `matched`, `not_matched`, `missing_evidence`. Это смешивает два разных сценария из [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L42-L43):
  1. Проверка **завершилась** и подтвердила отсутствие документа (`not_found_in_source`) → начисляются `missingEvidencePoints` ([spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L68)).
  2. Проверка **не выполнена** (`unavailable`, `error`, `disabled_by_officer`) → правило `unevaluated`, баллы за отсутствие доказательств **не** начисляются, а при отсутствии совпадений статус становится `Insufficient evidence` ([spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L69)).
- Не определено, где хранится список **обязательных проверок** (mandatory checks) для юрисдикции: ни `scoring_templates`, ни `flow_settings` его не содержат, хотя `ScoringEngine` и `InvestigationHarness` на него опираются.

### 2. RBAC для `company_representative` невозможно реализовать с текущей схемой БД
- В API и разделе Security заявлено, что `company_representative` имеет доступ только к **своему кейсу** (`Officer / Representative (own case)`, [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L117-L118), [L342](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L342)).
- В таблице `investigations` ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L185)) нет ни `submitted_by` / `representative_id`, ни связующей таблицы участников кейса (есть только `case_materials.uploaded_by`). Проверить владение кейсом по такой схеме нельзя.

### 3. Переоценённая защита от indirect prompt injection
- В таблице угроз ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L340)) утверждается, что вынесение `ScoringEngine` наружу защищает от манипуляции оценкой. Но согласно диаграмме последовательности ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L273)), именно **LLM формирует `RecordedFindings`**, который затем подаётся в `ScoringEngine`.
- Prompt injection на сайте компании или в загруженном PDF может заставить модель записать в `RecordedFindings` ложные факты (например, скрыть санкционное совпадение или несоответствие деятельности), и детерминированный `ScoringEngine` добросовестно выдаст `Low`. В дизайне не разделены факты, которые `InvestigationHarness` обязан вычислять детерминированно из ответов инструментов (возраст регистрации, санкционные хиты, повторные заявки, арифметика долей), и факты, требующие интерпретации LLM.

### 4. Синхронный парсинг PDF и Vision-LLM OCR внутри HTTP-запроса `/confirm`
- В [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L231-L236) и [L379](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L379) эндпоинт `POST /cases/:caseId/materials/:materialId/confirm` синхронно скачивает файл из S3, рендерит страницы сканированного PDF в изображения и вызывает vision-LLM через OpenRouter.
- Для многостраничного скана это приведёт к HTTP-таймаутам и пикам памяти в `apps/api`. Кроме того, этот путь вызова OpenRouter не описан в контексте `TracePolicy` — есть риск утечки содержимого реальных UK filings в Langfuse, что нарушает [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L89).
- Для рендера страниц в `unpdf` (`renderPageAsImage`) требуется нативная зависимость canvas (например, `@napi-rs/canvas`), которая не указана в Dependencies.

### 5. Непроработанная надёжность Outbox + RabbitMQ + конкурентное выполнение
- **Outbox:** не указано, какой процесс запускает `OutboxPublisher`, как защищён polling от дублей при нескольких инстансах (нет `FOR UPDATE SKIP LOCKED` / leasing), и что происходит с `investigation_runs.status`, если outbox job переходит в `failed` (ран навечно зависнет в `queued`).
- **Ретраи и DLQ:** не описан механизм отложенных ретраев в RabbitMQ ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L143)). Простой `nack(requeue: true)` даёт бесконечный цикл без задержки и счётчика попыток; также не учтён `consumer_timeout` RabbitMQ для долгих запусков.
- **Идемпотентность и гонки при redelivery:** проверка только `status === 'completed'` ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L414)) не предотвращает параллельное выполнение одного `runId` двумя воркерами при redelivery. Кроме того, формулировка «reset partial state idempotently» противоречит append-only таблице `run_tool_executions` ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L191)), где нет `attempt` / `action_id`.

---

## Архитектурные пробелы и проблемы модели данных

1. **Гонки и логика инкремента `case_revisions` при загрузке файлов:**
   - В диаграмме 1 ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L221-L237)) клиент загружает файлы по одному, а `/confirm` «повышает ревизию, если это post-intake». Как API отличает intake от post-intake, если нет статуса `draft` или явного submit? Загрузка 3 новых документов post-intake создаст 3 лишние ревизии вместо одной, а параллельные вызовы `/confirm` упрутся в race condition на `unique(investigation_id, revision)`.
2. **Нестыковка схемы `case_materials` с требованиями к чтению документов и хранению доказательств:**
   - Инструмент `read_case_material` требует постраничного доступа (`pageStart`, `pageEnd`) и оглавления ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L383)), но в `case_materials` есть только плоское поле `extracted_text TEXT` без разбиения по страницам и без `origin` / `type` / `source_date` (которые есть в [case-input.schema.json](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/data/kyb/case-input.schema.json#L44-L55)).
   - Не определено хранилище **retained external evidence** (сырые ответы Companies House, сохранённые страницы сайта, фрагменты санкционных записей). `run_tool_executions` хранит только `output_summary`, тогда как [product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md#L21) требует ссылаться на сохранённую страницу и конкретный фрагмент текста.
3. **Неявная стратегия `DELETE` для материалов:**
   - В API и таблице ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L119), [L187](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L187)) удаление — это soft-delete через `removed_in_revision`, чтобы не ломать ссылки в старых отчётах. При этом в `DocumentStore` есть `deleteObject` ([L153](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L153)), но не описано, когда реально удаляется бинарник из S3 и может ли офицер скачать soft-deleted файл из исторического отчёта.
4. **Неопределённый жизненный цикл `investigations.status` и `case_comments.ai_remark`:**
   - Не заданы допустимые значения и переходы `investigations.status` (включая состояние ожидания решения офицера и поведение при поступлении новых документов после решения).
   - В `case_comments` есть `author_type: 'ai_remark'` ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L194)), но без привязки к `run_id` и без упоминания в диаграмме 2, кто и когда создаёт эти записи.
5. **Upsert в `companies` по `(jurisdiction, registration_number)` на этапе intake:**
   - Апсерт по сырым неподтверждённым данным из формы заявки ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L184), [L217](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L217)) без нормализации и проверки может склеить несвязанные заявки при опечатке или намеренном вводе чужого регистрационного номера.
6. **Не указано, как разделяются `apps/api` и `apps/worker` в монорепозитории:**
   - Формулировка «`apps/worker`, sharing domain modules with `apps/api`» ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L7)) не объясняет структуру пакетов: в [pnpm-workspace.yaml](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/pnpm-workspace.yaml) предполагаются `packages/*`, тогда как в [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L94) из общих пакетов указан только `@kyc/contracts`. Импорт из `apps/api` напрямую в `apps/worker` нарушает границы пакетов.
7. **Не описано, как выбираются адаптеры (`Synthetic` vs `UK demo`) и как задаётся `reviewDate`:**
   - В [design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L68) два набора адаптеров, но не указано, по какому флагу (`data_class`? конфиг кейса?) воркер выбирает между синтетическими фикстурами и живыми UK-источниками. Также нигде в HTTP API не передаётся `reviewDate` для датированных тестовых сценариев.

---

## Пробелы по безопасности и приватности

1. **SSRF-защита неполная ([design.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L341)):**
   - Не учтён **DNS rebinding (TOCTOU)**: если проверять IP отдельно, а затем делать `fetch(url)`, второй DNS-запрос может вернуть внутренний адрес; требуется pinning IP в custom lookup/dispatcher с сохранением `Host`/SNI.
   - Не упомянуты IPv4-mapped IPv6 (`::ffff:127.0.0.1`), CGNAT (`100.64.0.0/10`), `0.0.0.0/8`, а также лимит количества редиректов.
2. **Уязвимое назначение `data_class` для `TracePolicy`:**
   - Не описано, кто и как выставляет `data_class` (`synthetic | demo_real | eval_real`) при создании кейса/запуска, и является ли политика fail-closed (по умолчанию metadata-only, если явно не подтверждено `synthetic`).
   - Текущая реализация [langfuse-telemetry.ts](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/apps/api/src/observability/langfuse-telemetry.ts) и [llm.service.ts](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/apps/api/src/llm/llm.service.ts) вообще не имеет фильтрации/маскирования спанов — в дизайне не отражено, как гарантировать, что ни `LlmService`, ни `RuleCompilerService`, ни Vision-OCR не отправят содержимое реального UK filing в Langfuse.

---

## Расхождения со спецификациями и существующим кодом

1. **Противоречие внутри самого `design.md` по S3:**
   - В [L76](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L76) написано *(self-hosted provider choice is evaluated under Dependencies and Alternatives)*, но в [L362](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L362) и [L402](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L402) выбран **AWS S3** и self-hosted MinIO отклонён. При этом не указано, как работает S3 в локальном Docker Compose.
2. **Не закрыты источники для двух из семи заявленных инструментов:**
   - В [L147](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L147) объявлены `search_public_records` (нужен для adverse media и подтверждения бизнес-активности в [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L54-L56)) и `verify_document_integrity` ([product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md#L23)), но в таблице Dependencies ([L358-L366](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L358-L366)) нет никаких внешних сервисов или библиотек, обеспечивающих эти два инструмента в UK-демо.
3. **Расхождение с `spec.md` по чату для настройки правил:**
   - [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L25) и критерий приёмки [L63](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L63) явно требуют настройки правил **в чате с агентом**, тогда как `design.md` переносит это в inline-форму на странице шаблонов и откладывает чат ([L54](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L54), [L404](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L404)). Это явное отклонение от спеки, которое нужно либо согласовать изменением `spec.md`, либо вернуть в скоуп.
4. **Пробелы в UI-покрытии требований `product.md`:**
   - При двух вкладках кейса (**Overview** и **Evidence**, [L49-L51](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L49-L51)) не описано, где в интерфейсе кейса отображаются: история запусков и вызванные инструменты ([product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md#L33)), переключение/сравнение ревизий и прошлых отчётов ([product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md#L29)), переопределение инструментов на уровне кейса (`PATCH /cases/:caseId/tools`), а также просмотр цитируемых синтетических/реестровых доказательств (у которых нет файла в S3).
5. **Не описана интеграция с существующим ownership-модулем и доработка `LlmService`:**
   - [product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md#L19) требует переиспользовать существующий отчёт владения ([ownership-report.ts](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/apps/api/src/investigations/ownership/ownership-report.ts)), но `design.md` не объясняет, как он встраивается в новый ReAct-агент.
   - Текущий [llm.service.ts](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/apps/api/src/llm/llm.service.ts) умеет только `withStructuredOutput` с таймаутом 60 с и `maxRetries: 0`; в дизайне не отражено расширение `LlmService` под tool calling и мультимодальные запросы (Vision-OCR).

---

## Технические детали и мелкие замечания

- **Zod 4 + NestJS Swagger ([L104](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L104)):** `@nestjs/swagger` сам не читает схемы Zod из `@kyc/contracts` — не указан мост (например, `nestjs-zod` или генерация OpenAPI через `z.toJSONSchema()`).
- **Better Auth + JWT + NestJS/Fastify ([L60](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L60), [L376](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L376)):** Better Auth работает на Web Standard `Request/Response` и по умолчанию использует cookie-сессии (JWT — отдельный плагин); не описаны интеграция с Fastify-адаптером, флоу регистрации/логина `company_representative` и ротация/валидация токенов.
- **`RuleCompilerService` без статуса `unsupported` ([L123](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L123)):** эндпоинт `/templates/rules/compile` возвращает только `needs_clarification` или `compiled`, но не обрабатывает случай, когда офицер вводит условие по полю, которого нет в `RecordedFindings`.
- **Качество матчинга санкций на `pg_trgm` ([L366](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L366)):** не описаны нормализация имён/юрлиц, пороги сходства и правило разделения `possibleMatch` (по одному имени, [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L58)) от подтверждённого совпадения (`confirmedMatch`).
- **Нейминг сущностей:** в API используется `caseId` (`/cases/:caseId`), а в таблицах БД — `investigations` и `investigation_id`, хотя в [GLOSSARY.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/GLOSSARY.md#L5) базовый термин — **Case** (`caseId`). Это создаёт лишнее переключение контекста.
