**Вердикт — требует доработки перед реализацией.** Архитектурная основа хорошая. Особенно удачны детерминированный скоринг, фиксация настроек каждого запуска, transactional outbox и разделение ответственности между моделью и приложением.

Нашёл 9 существенных замечаний.

### Соответствие архитектуре проекта

| Приоритет | Замечание |
| --- | --- |
| 🔴 P1 | **Обязательные проверки зависят от LLM.** Модель может сразу вернуть итоговый отчёт, пропустив доступные проверки. Воркер проверяет полноту только после завершения цикла. Это расходится с [архитектурой проекта](/Users/vasiliysmirnov/Documents/projects/kyc-agent/docs/architecture/technical-stack.md:96). [Строка 271](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:271) |
| 🔴 P1 | **Повторная доставка задания может запустить два расследования одновременно.** Проверка `completed` не защищает от одновременной обработки двумя воркерами. Возможны повторные платные вызовы и перезапись результатов. [Строка 414](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:414) |
| 🟠 P2 | **Потеря задания при публикации.** Outbox помечается как `sent` после publisher confirm. RabbitMQ подтверждает даже сообщения, не попавшие ни в одну очередь. [Строка 262](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:262) · [Документация RabbitMQ](https://www.rabbitmq.com/docs/confirms) |

### Соответствие спецификации

| Приоритет | Замечание |
| --- | --- |
| 🔴 P1 | **Не определена принадлежность заявки представителю.** API разрешает работу со своими заявками, но в модели данных отсутствует связь между представителем и заявкой. [Строка 185](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:185) |
| 🔴 P1 | **Скрининг может ошибочно считаться завершённым.** Если LLM пропустила второго владельца в выписке, механизм сверки может этого не обнаружить. Независимый источник полного списка проверяемых лиц не описан. [Строка 281](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:281) · [Требование](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md:38) |
| 🔴 P1 | **Не определён приоритет `Insufficient evidence` над скорингом.** При отсутствии совпадений и начислении 10 баллов за недостающий документ результат может оказаться `low`, хотя спецификация требует оставить уровень риска неопределённым. [Строка 69](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:69) · [Требование](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md:43) |
| 🔴 P1 | **Не гарантирована неизменность доказательств.** Подтверждённый документ можно перезаписать до истечения presigned URL. Сохранённый текст и оригинал документа могут разойтись. [Строка 235](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:235) · [Документация AWS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) |
| 🔴 P1 | **Возможна утечка реального документа в Langfuse при OCR.** Распознавание происходит до создания investigation run, а политика ограничения трассировки привязана к классу запуска. [Строка 379](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:379) · [Требование](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md:89) |
| 🟠 P2 | **Изменён согласованный пользовательский сценарий.** Настройка правил через чат заменена вопросами внутри карточки правила. Это прямо расходится с acceptance criteria. [Строка 404](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/design.md:404) · [Требование](/Users/vasiliysmirnov/Documents/projects/kyc-agent/specs/business-onboarding/spec.md:63) |

**Итого — 3 замечания по архитектуре и 6 по спецификации.** Наиболее серьёзные проблемы связаны с полнотой обязательных проверок, достоверностью доказательств и корректностью оценки риска.
