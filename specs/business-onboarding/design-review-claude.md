# Ревью: specs/business-onboarding/design.md

Автор ревью: Claude (Anthropic), 12 декабря 2026.

Документ проверен по [spec.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md), [product.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/product.md), [GLOSSARY.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/GLOSSARY.md), [technical-stack.md](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/docs/architecture/technical-stack.md) и текущему коду (`apps/api`, `apps/web`, `package.json`).

**Итог:** инфраструктурная часть (outbox, RabbitMQ, S3, auth, SSRF) проработана хорошо и совпадает с technical-stack.md. Слабое место — доменное ядро, которое и проверяют acceptance criteria: схема `RecordedFindings`, mandatory checks, связь rule → evidence → tool outcome и семантика ревизий. Эти вещи либо не описаны, либо противоречат спеке. В текущем виде по документу нельзя реализовать ScoringEngine так, чтобы прошли AC.

---

## Блокеры

### 1. Нет схемы `RecordedFindings`, а на ней держится весь скоринг
`RuleCompilerService` компилирует условия «против схемы RecordedFindings» ([L312](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L312), [L323](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L323)), ScoringEngine её же вычисляет, а сама схема нигде не описана. Чтобы покрыть политику UK demo ([spec L52–58](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L52-L58)), нужно хотя бы: parties (с ролью и идентификаторами), ownership links с цепочкой и производной долей, screening results на пару «party × source», discrepancies (поле, два значения, единицы, даты), website/activity evidence, количество независимых публичных источников, дата регистрации. Без этой схемы не проверить, что DSL вообще может выразить правила из спеки.

### 2. Mandatory checks нигде не моделируются
Спека требует отчитываться о каждой mandatory check, которая не запускалась, с причиной ([spec L37](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L37)), а в product.md сказано, что набор mandatory checks задаёт процедура. В дизайне Harness «verifies mandatory check coverage» ([L66](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L66)), но:
- нет ни таблицы, ни поля, ни seed-определения со списком mandatory checks по юрисдикции;
- нет маппинга check → tool(s). `run_tool_executions.check_kind` есть, а каталога checks нет.

С этим связано прямое противоречие. Outcome `disabled_by_officer` описан как «blocked by InvestigationHarness» ([L151](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L151)), но Harness фильтрует ToolRegistry до allowlist ([L269](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L269), [L340](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L340)). Агент отключённый tool не видит, значит не может его вызвать, и строка `disabled_by_officer` никогда не появится. Покрытие mandatory checks должен детерминированно считать Harness по процедуре и allowlist, а не выводить из вызовов агента. Только так выполняются сценарий из product.md («disabled / zero hits / source failure — три различимых исхода») и edge case из спеки.

### 3. Состояния правил не соответствуют спеке
Спека различает: matched, evaluated no match, unevaluated из-за missing evidence. Отдельно она различает основание: points начисляются только когда *завершённая* проверка установила отсутствие материала, а при failure/skip check остаётся открытым без points ([spec L41–43](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L41-L43), AC [L68](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L68)–[L69](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L69)). У ScoringEngine только `matched | not_matched | missing_evidence` ([L69](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L69)), и непонятно:
- как `rule.requiredEvidence` связывается с конкретной tool execution и её outcome (`not_found_in_source` против `unavailable`/`error`);
- каков точный алгоритм «Insufficient evidence». В спеке он срабатывает только когда **ни одно правило не сматчилось** и при этом есть unevaluated rule или незавершённая mandatory check. В AC L68 при отсутствующей выписке получается 75 (high), а не Insufficient evidence;
- что такое «applicable rule» и как определяется применимость.

Нужны явная функция `evaluateScoring` (псевдокод или таблица решений) и тесты на AC L66, L68, L69 в виде таблицы входов и выходов.

### 4. Agent Chat заменён inline-уточнением, хотя спека и AC требуют чат
В спеке написано «configures scoring rules with the agent in the same chat» ([L25](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L25)), и AC [L63](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L63) начинается со слов «While configuring the flow in chat…». Дизайн переносит чат в deferred ([L54](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L54), [L404](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L404)), а в `apps/web/src/features/agent-chat` чат уже есть. Это осознанное отклонение от спеки, но оформлено оно как обычное решение. Нужно либо согласовать и обновить спеку, либо вернуть чат.

---

## Важные замечания

### Доказательства и воспроизводимость
- **Ответы источников не сохраняются как materials.** Спека требует «cite the retained page and passage» и цитирования каждого ownership link. В `case_materials` попадают только загрузки и filings, а ответы Companies House, страницы сайта и результаты screening лежат только в `run_tool_executions.output_summary`. Нужна модель retained source records (с хранением в S3/PG и id для `sourceIds`), согласованная с глоссарием (material = «application, registry record, shareholder extract»).
- **Живые источники ломают «same revision».** AC [L66](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L66) требует rerun той же ревизии и детерминированный результат при смене порога. Повторный прогон LLM и live-адаптеров может вернуть другие findings. Есть два варианта: (а) кэшировать source responses в snapshot ревизии (по глоссарию snapshot включает «prepared check results»); (б) завести API re-score по `recorded_findings` без LLM. Сейчас zero-LLM rescoring упомянут только для evals.
- **Семантика ревизий.** Каждый `confirm` поднимает ревизию ([L118](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L118)), и загрузка пяти файлов даёт пять ревизий. Критерий «post-intake» ([L235](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L235)) не определён. `DELETE` выставляет `removed_in_revision`, но про продвижение ревизии ничего не сказано, хотя удаление меняет snapshot. Не сказано и то, кто и когда задаёт `review_date`. Нужна явная модель: батч материалов → одна ревизия; удаление → новая ревизия.

### Доверие к выводу LLM
- Детерминированный ScoringEngine работает поверх `RecordedFindings`, которые пишет LLM. Prompt injection в filing может заставить агента «записать» отсутствие sanctions hit или верную долю владения. Проверка `sourceIds` ([L411](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L411)) подтверждает только существование источника, но не содержание. Фактические поля (результаты screening, registry fields, дата регистрации) лучше брать прямо из typed tool results, а от LLM оставить интерпретацию (activity mismatch, allegations). Это стоит добавить в threat model.
- **Screening reconciliation**: не описано, откуда берётся список parties, как матчатся имена между application, registry и screening и как хранится «possible match» до подтверждения идентификаторами ([spec L58](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L58), product.md «supporting / conflicting identifiers»). В outcomes tools нет состояния possible match.

### Безопасность и приватность
- **TracePolicy должен работать по принципу default-deny.** Сейчас полные трейсы включены по умолчанию, а для `demo_real` они урезаются ([L70](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L70)). Не определено, кто выставляет `data_class`. Любая загрузка человеком потенциально реальная, поэтому класс должен выводиться детерминированно с дефолтом `demo_real`. Отдельно стоит проверить автоинструментацию LangChain/OTel, `error_message`, логи и DLQ payload: спека запрещает утечку в том числе «details reproduced in the model's report».
- **`eval_real` и «separate real UK companies» в evaluation datasets** ([L82](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L82), [L190](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L190)) спека не просит: сравнение моделей в ней идёт на synthetic case revisions ([spec L75](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md#L75)). Это расширение scope с приватностными последствиями.
- **`find_prior_applications` — это контролируемый cross-case доступ.** Он противоречит заявленной case-scoped изоляции. Нужно явно указать, что поиск идёт только по identifiers из доверенных данных кейса (не из аргументов LLM) и возвращает метаданные, а не материалы чужих заявок.
- **Representative «own case» нечем проверить**: в модели данных нет связи representative ↔ case (`investigations` не имеет user FK). Права `GET /cases` для representative сформулированы двусмысленно ([L113](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L113)).
- **Presigned PUT не ограничивает размер.** Лимит в 20 MB проверяется только постфактум на `/confirm`. Если лимит нужен на этапе загрузки, используйте presigned POST с `content-length-range`.
- SSRF: стоит добавить pinning резолвнутого IP (защита от DNS rebinding между проверкой и запросом).

### Архитектурные несостыковки
- **Где живёт код, общий для API и worker?** «Sharing domain modules with `apps/api`» ([L7](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L7)) означает импорт из чужого app. В technical-stack.md для этого предусмотрены `packages/db` и `packages/investigation`. Evals лежат в `apps/api/src/evals` и вызывают Harness, а Harness по диаграмме находится в worker. Нужно определить пакетную границу.
- **Outbox publisher**: не указано, в каком процессе он работает и как защищён от параллельных инстансов (`FOR UPDATE SKIP LOCKED`). Не определено, чем `outbox_jobs.status = failed` отличается от DLQ.
- **Retry и redelivery**: «bounded retries» в RabbitMQ требуют конкретного механизма (delivery-limit у quorum queue или delay queue + счётчик). После краша run остаётся в `running`, а правило «ack if completed» ([L414](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L414)) этот случай не покрывает. «Reconcile or reset partial state» не объясняет, что делать с append-only `run_tool_executions`. Нужны attempt number или idempotency key на tool call, а также lease/heartbeat. Длительность run нужно согласовать с consumer ack timeout.
- **S3**: в Components написано «S3-compatible, self-hosted choice evaluated under Alternatives» ([L76](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L76)), а в Alternatives выбран AWS S3 и отвергнут MinIO ([L402](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L402)). Не описано, чем заменить S3 при локальной разработке в Docker Compose. SSE-KMS и CloudTrail для synthetic demo выглядят избыточно.
- **DSL правил не выбран** («AST / JSONLogic», [L65](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L65)). AC L63 требует арифметики дат в календарных месяцах относительно `reviewDate` (11 мес. → match, ровно 12 → no match), а в JSONLogic такого нет. Нужно выбрать DSL, определить операторы дат и семантику месяцев, а также версионировать предикаты вместе со схемой `RecordedFindings`.
- **Решение офицера**: нет ограничений (run должен быть `completed` и относиться к этому case), не определено, что происходит с решением при появлении новой ревизии, и не описана статусная модель кейса (`investigations.status` не определён), хотя спека требует «await the compliance officer's decision».

### Покрытие product.md
- Нет потока document request к representative, когда ownership branch упирается в corporate shareholder (product.md «prepares a request for the specific document»).
- Нет сравнения отчётов между ревизиями («which question the new material resolved and which findings changed»).
- Не сказано, какие tools покрывают Representative authority, Industry classification и First transaction и откуда берёт данные `verify_document_integrity`.
- Per-run выбор tools («repeat the run on the same revision with a different tool selection») реализован только через PATCH настроек кейса. Это допустимо, но стоит сказать явно.

---

## Мелочи
- Терминология: «Global Template» — новый термин без определения, в спеке это «company onboarding flow settings». Таблица `investigations` в смысле case рядом с `investigation_runs` путает. По глоссарию лучше назвать её `cases`.
- Не написано, что `template_snapshot` должен включать имя шаблона (спека L40: «report retains the template name»).
- `case_comments.author_type = ai_remark`: ни в одном потоке не описано, кто создаёт AI remarks.
- Upsert `companies` по `(jurisdiction, registration_number)` перезаписывает `legal_name` данными заявителя; «attach to active case» в [L217](file:///Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md#L217) не определено.
- В Migrations не сказано, что будет с существующими `agent-chat`, `company-messages`, `case-history` в `apps/web`.
- `unpdf` для рендера страниц в изображения в Node, насколько я знаю, требует `@napi-rs/canvas`. Это нужно проверить и добавить в зависимости.
- OpenSanctions `CC BY-NC 4.0`: нужно отдельно проверить, что проект действительно некоммерческий.
- Расхождение с technical-stack.md (AI SDK Core → LangChain) соответствует коду, но сам technical-stack.md стоит обновить, иначе документы противоречат друг другу.

## Что сделано хорошо
- Авторизация tools, изоляция кейсов и скоринг вынесены в детерминированный код; есть явный threat model с SSRF и prompt injection.
- Snapshot шаблона и allowlist в run, soft-delete по ревизиям и append-only журнал вызовов tools.
- Outcome tools разделены на `not_found_in_source`, `unavailable` и `error`, и это правильно ложится на правило начисления missing-evidence points.
- Alternatives и Risks конкретные, с явными ссылками на ограничения спеки.
