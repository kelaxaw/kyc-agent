# Business onboarding investigation

## The case and its evidence

**Case** — the investigation of one company's onboarding application. The **applicant company** (`subject`) is the company under review.

**Case revision** (`revision`) — a numbered version of the materials available for review in a case. When new evidence is added, the case advances to a new revision.

**Review date** (`reviewDate`) — the date as of which the evidence in a case revision is assessed.

**Case snapshot** — the application, materials, and prepared check results available at one revision. An **investigation run** examines a selected revision. Running another model on the same snapshot keeps the same revision number.

**Evidence** — information that supports or contradicts a finding. A **material** is an identifiable item that carries evidence, such as an application, a registry record, or a shareholder extract.

**Evidence citation** (`sourceIds`) — a reference from a finding to the material or materials that support it. Establishing indirect ownership can require a citation for each link in the chain.

## Ownership findings

**Ownership** (`ownership`) — the interests that people or companies hold in the applicant company. An **ownership finding** records one owner's relationship and percentage, together with its supporting materials.

**Owner** (`owner`) — the person or company holding the interest described in a finding. A corporate shareholder can itself have owners.

**Ownership relationship** (`relationship`) — how the owner holds the interest. A **direct owner** holds a stake in the applicant company itself. An **indirect owner** holds a stake through one or more intermediate companies.

**Ownership percentage** (`percent`) — the owner's share of the applicant company, expressed on a scale from 0 to 100. For indirect ownership, the percentage accounts for the ownership links through intermediate companies.

**Missing evidence** (`missingEvidence`) — material needed to resolve an open ownership question. Each request identifies the company whose ownership needs clarification (`company`) and the type of document needed (`documentType`).
