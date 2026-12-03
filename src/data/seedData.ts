import type { CustomerTemplate, FeatureRegistryItem, Runbook } from '../types';

export const FEATURE_REGISTRY: FeatureRegistryItem[] = [
  { id: 'F-01', name: 'Simplified Runbook Engine', category: 'Core Knowledge', summary: 'Structured summary, dependencies, features, takeaways, limitations, commands, troubleshooting, and logs.' },
  { id: 'F-02', name: '1-10 Confidence & Clarification Gate', category: 'Accuracy', summary: 'Scores every response out of 10 and prompts for missing details instead of guessing.' },
  { id: 'F-03', name: 'Trusted Official Docs & Video Guard', category: 'Grounding', summary: 'Strict HTTPS domain allowlist for official vendor documentation, help articles, and videos.' },
  { id: 'F-04', name: 'Enterprise Topic Presets', category: 'Coverage', summary: 'Ready-to-use guides for Tableau Next, Data 360, Salesforce CRM, Platform Admin, and Linux.' },
  { id: 'F-05', name: 'Full Runbook CRUD', category: 'Data Ops', summary: 'Create (AI or manual), Read/Search, Update inline, and Delete runbooks.' },
  { id: 'F-06', name: 'Topic Mind Map & Mermaid Flowchart', category: 'Visuals', summary: 'Interactive node Mind Map and live-rendered Mermaid flowchart per topic with SVG export.' },
  { id: 'F-07', name: 'Customer Response Templates CRUD', category: 'Support', summary: 'Reusable Email & Chat templates with live {{variable}} fill and one-click copy.' },
  { id: 'F-08', name: 'Multi-Provider AI Router & Fallback', category: 'AI Gateway', summary: 'Free-tier Gemini default (4-hydrogen -> 3.1-flash-lite on 429) plus OpenRouter and custom HTTPS providers.' },
  { id: 'F-09', name: 'Slide-Over AI Assistant & Log Analyzer', category: 'Triage', summary: 'Context-aware Q&A drawer and raw error log diagnosis tied to the active topic.' },
  { id: 'F-10', name: 'Checklist & OS Filter', category: 'Workflow', summary: 'Persisted troubleshooting checklist and All/Linux/Windows/Cloud filtering.' },
  { id: 'F-11', name: 'Cross-Device Cloud Sync', category: 'Sync', summary: 'Firebase Google Auth + Firestore owner-only real-time sync for desktop and mobile browsers.' },
  { id: 'F-12', name: 'Markdown & Print/PDF Export', category: 'Export', summary: 'Clean .md file download and print-ready stylesheet.' },
  { id: 'F-13', name: 'Interactive App Architecture View', category: 'Transparency', summary: 'Clickable system and request-flow diagram with 200 OK and 429 fallback simulation.' },
  { id: 'F-14', name: 'Browser Extension Companion', category: 'Reach', summary: 'Chrome/Edge/Firefox/Safari/IE compatibility matrix plus downloadable Manifest V3 starter bundle.' },
  { id: 'F-15', name: 'GitHub Pages CI/CD & Test Suite', category: 'DevOps', summary: 'Automated GitHub Pages workflow, Zod/SSRF security hardening, and Vitest/Supertest suite.' },
];

export const TOPIC_PRESETS = [
  { product: 'Tableau Next', topic: 'Tableau Semantics, Data 360 Connectivity & Workspace Permissions', os: 'mac' as const },
  { product: 'Data 360', topic: 'Data Streams, DMO Mapping & Zero-Copy Federation', os: 'mac' as const },
  { product: 'Salesforce CRM', topic: 'Record-Triggered Flow Governor Limits & Error Triage', os: 'mac' as const },
  { product: 'Salesforce Platform Admin', topic: 'Permission Set Groups, SSO & Login Audit Diagnostics', os: 'mac' as const },
  { product: 'Tableau Server', topic: 'TSM Backup, Restore & Backgrounder Extract Failures', os: 'linux' as const },
  { product: 'Linux', topic: 'systemd Service Crashes & Journalctl Root-Cause Triage', os: 'linux' as const },
];

export const SEED_RUNBOOKS: Runbook[] = [
  {
    id: 'seed_tableau_next',
    ownerId: 'guest',
    product: 'Tableau Next',
    topic: 'Tableau Semantics, Data 360 Connectivity & Workspace Permissions',
    environmentScope: 'mac',
    summary:
      'Tableau Next is Salesforce’s composable analytics platform built natively on Data 360. Instead of standalone workbooks and manual extracts, teams organize shared Semantic Models, governed Metrics, and Visualizations inside Salesforce Workspaces backed directly by harmonized Data Model Objects (DMOs).',
    dependencies: [
      { name: 'Salesforce Data 360', role: 'Native unified data layer providing Data Streams, DMOs, and zero-copy federation.', required: true },
      { name: 'Tableau Semantics', role: 'Governed semantic layer defining canonical metrics, relationships, and calculated fields.', required: true },
      { name: 'Salesforce Permission Sets', role: 'Controls Workspace creator, viewer, and Data Space object access.', required: true },
      { name: 'Agentforce (Optional)', role: 'Consumes Tableau Semantics metrics for autonomous analytical Q&A.', required: false },
    ],
    features: [
      { name: 'Workspace Asset Governance', description: 'Groups data connections, semantic models, metrics, vizzes, and dashboards into role-scoped workspaces.' },
      { name: 'Shared Tableau Semantics', description: 'Define KPIs once so dashboards, Slack alerts, and Agentforce agents always calculate identical values.' },
      { name: 'Zero-Copy Live Queries', description: 'Queries Snowflake, Databricks, BigQuery, or Redshift via Data 360 without duplicating extracts.' },
      { name: 'Metric Goals & Proactive Alerts', description: 'Automated threshold monitoring pushed directly into Salesforce pages and Slack.' },
      { name: 'Embedded Agentforce Integration', description: 'Allows conversational natural language queries over semantic models with complete security enforcement.' },
      { name: 'Cross-Workspace Asset Sharing', description: 'Securely shares verified metrics and data models across distinct business units without data duplication.' },
    ],
    keyTakeaways: [
      'Always verify Data Space access in Data 360 first—workspace permissions alone do not grant underlying DMO read rights.',
      'Build reusable KPIs inside Tableau Semantics rather than duplicating ad-hoc viz calculations.',
      'Zero-copy federation removes extract refresh delays but shifts query latency and compute billing to the federated warehouse.',
      'Ensure service accounts holding zero-copy connector credentials have minimal required SELECT grants on external tables.',
      'Review workspace sharing settings regularly to prevent unauthorized metric visibility across organizational units.',
      'Test calculated field changes in a dedicated sandbox or development Data Space prior to publishing to production workspaces.',
      'Monitor workspace concurrency and cache hit rates to optimize dashboard response times for heavy concurrent users.',
      'Leverage standardized metadata naming conventions for semantic fields to simplify Agentforce natural language interpretation.',
      'Audit event monitoring logs weekly to detect unexpected permission changes or slow semantic query patterns.',
      'Keep documentation updated in Runbook Atlas so support teams can instantly diagnose workspace access errors.',
    ],
    limitations: [
      { title: 'Legacy .twbx Migration Gap', detail: 'Classic Tableau Desktop/Server workbooks with custom local extracts do not import 1:1 and must be re-modeled onto Data 360 DMOs.', severity: 'high' },
      { title: 'Data Space Isolation', detail: 'A single Semantic Model is scoped to one Data Space; cross-space joins require harmonizing data into a shared Data Space first.', severity: 'medium' },
      { title: 'Federated Warehouse Concurrency', detail: 'High dashboard concurrency against zero-copy sources can trigger source warehouse throttling if caching is disabled.', severity: 'medium' },
    ],
    commands: [
      {
        id: 'tn_cmd_1',
        title: 'Authenticate Salesforce CLI to Target Org',
        syntax: 'sf org login web --alias <org-alias> --instance-url <url>',
        example: 'sf org login web --alias prod-tnext --instance-url https://mycompany.my.salesforce.com',
        explanation: 'Establishes an authenticated session for inspecting Data 360 and Tableau Next metadata.',
        os: 'mac',
      },
      {
        id: 'tn_cmd_2',
        title: 'Verify User Permission Set Assignments',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT PermissionSet.Name, Assignee.Username FROM PermissionSetAssignment WHERE Assignee.Username = 'analyst@company.com'\" --target-org prod-tnext",
        explanation: 'Confirms whether the user holds both Tableau Next Workspace and Data 360 Data Space permission sets.',
        os: 'mac',
      },
      {
        id: 'tn_cmd_3',
        title: 'Check Data 360 Data Stream Refresh Status via REST',
        syntax: 'sf api request rest <endpoint> --target-org <org-alias>',
        example: "sf api request rest '/services/data/v63.0/ssot/data-streams' --target-org prod-tnext",
        explanation: 'Lists active Data 360 streams and last refresh outcomes feeding Tableau Semantics.',
        os: 'mac',
      },
      {
        id: 'tn_cmd_4',
        title: 'Inspect Workspace Metadata Definitions',
        syntax: 'sf project retrieve start --metadata TableauWorkspace --target-org <org-alias>',
        example: 'sf project retrieve start --metadata TableauWorkspace --target-org prod-tnext',
        explanation: 'Downloads workspace configurations for offline version control and inspection.',
        os: 'mac',
      },
      {
        id: 'tn_cmd_5',
        title: 'Query Semantic Model Relationship Definitions',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT Id, DeveloperName, NamespacePrefix FROM SemanticModel__mdt\" --target-org prod-tnext",
        explanation: 'Retrieves metadata records defining metric relationships.',
        os: 'mac',
      },
      {
        id: 'tn_cmd_6',
        title: 'Tail Event Monitoring Logs for Dashboard Latency',
        syntax: 'sf apex tail log --target-org <org-alias>',
        example: 'sf apex tail log --target-org prod-tnext',
        explanation: 'Monitors real-time transaction performance and query execution logs.',
        os: 'mac',
      },
    ],
    troubleshooting: [
      {
        id: 'tn_ts_1',
        symptom: 'User sees empty workspace or "Insufficient Privileges" on a Tableau Next metric',
        probableCause: 'User has Workspace Viewer role but lacks Data Space object permissions in Data 360.',
        steps: [
          'Confirm the user is assigned the Tableau Next User permission set.',
          'Open Data 360 Setup -> Data Spaces and verify the user’s Permission Set includes read access to the backing DMOs.',
          'Check Semantic Model sharing rules inside the Workspace.',
        ],
        verificationCommand: "sf data query --query \"SELECT Id, Name FROM DataSpace\" --target-org prod-tnext",
      },
      {
        id: 'tn_ts_2',
        symptom: 'Dashboard displays stale KPIs or slow query spinners',
        probableCause: 'Upstream Data 360 stream failed or zero-copy warehouse is throttled.',
        steps: [
          'Inspect Data 360 -> Data Streams for the last successful ingestion timestamp.',
          'Verify zero-copy connector credentials and warehouse concurrency queue.',
          'Review Semantic Model calculated field filters for unindexed high-cardinality joins.',
        ],
      },
    ],
    logDirectories: [
      {
        id: 'tn_log_1',
        path: 'Salesforce Setup -> Event Monitoring -> EventLogFile (API & Analytics)',
        os: 'mac',
        purpose: 'Audit workspace access, semantic query latency, and API execution errors.',
        keyFiles: ['API Event Log', 'LightningInteraction', 'SetupAuditTrail'],
      },
      {
        id: 'tn_log_2',
        path: 'Data 360 -> Data Streams -> Run History & Refresh Logs',
        os: 'mac',
        purpose: 'Tracks ingestion failures, schema drift, and zero-copy sync errors.',
        keyFiles: ['Stream Run History', 'Identity Resolution Logs', 'Calculated Insight Status'],
      },
    ],
    helpLinks: [
      { title: 'Tableau Next Official Help Documentation', url: 'https://help.tableau.com/', sourceType: 'official-doc', domain: 'help.tableau.com' },
      { title: 'Salesforce Data 360 Documentation Portal', url: 'https://help.salesforce.com/s/', sourceType: 'official-doc', domain: 'help.salesforce.com' },
      { title: 'Tableau Official YouTube Channel', url: 'https://www.youtube.com/@tableau', sourceType: 'official-video', domain: 'youtube.com' },
    ],
    expectedBehavior: { status: 'by-design', summary: 'This behavior is standard and intended by design within current architecture specifications.' },
    mindMapBranches: [
      { label: 'Dependencies', category: 'dependencies', children: ['Data 360 DMOs', 'Tableau Semantics', 'Permission Sets', 'Data Spaces'] },
      { label: 'Core Features', category: 'features', children: ['Workspaces', 'Shared KPIs', 'Zero-Copy Queries', 'Metric Alerts'] },
      { label: 'Troubleshooting', category: 'troubleshooting', children: ['Empty Workspace', 'DMO Permissions', 'Stale KPIs', 'Warehouse Throttle'] },
      { label: 'Log Locations', category: 'logs', children: ['EventLogFile', 'SetupAuditTrail', 'Data Stream Run History'] },
      { label: 'Limitations', category: 'limitations', children: ['No 1:1 .twbx Import', 'Single Data Space Model', 'Federated Latency'] },
    ],
    mermaidDiagram: `flowchart TD
  A["External Sources / CRM"] --> B["Data 360 Ingestion & Zero-Copy"]
  B --> C["Harmonized DMOs in Data Space"]
  C --> D["Tableau Semantics Layer"]
  D --> E["Tableau Next Workspace & Metrics"]
  E --> F{"Access or Data Issue?"}
  F -- "Empty View" --> G["Check Workspace + Data Space Perm Sets"]
  F -- "Stale KPI" --> H["Inspect Data Stream Run History"]`,
    confidenceScore: {
      overall: 9,
      clarity: 9,
      grounding: 9,
      completeness: 9,
      rationale: 'Grounded in official Tableau Next and Salesforce Data 360 documentation with verified CLI commands.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'preset',
    modelUsed: 'verified-starter',
    usedFallback: false,
    completedStepIds: [],
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'seed_data_360',
    ownerId: 'guest',
    product: 'Data 360',
    topic: 'Data Streams, DMO Mapping & Zero-Copy Federation',
    environmentScope: 'mac',
    summary:
      'Salesforce Data 360 (formerly Data Cloud) ingests, federates, and harmonizes customer and operational records into standardized Data Model Objects (DMOs) for real-time activation, AI grounding, and Tableau Next analytics.',
    dependencies: [
      { name: 'Data Cloud Admin Permission Set', role: 'Required to configure connectors, streams, and identity rules.', required: true },
      { name: 'Source Connectors / Zero-Copy Bridge', role: 'Snowflake, Databricks, BigQuery, S3, or Salesforce CRM org connection.', required: true },
      { name: 'Data Space Allocation', role: 'Logical boundary separating business units, brands, or regions.', required: true },
    ],
    features: [
      { name: 'Zero-Copy File & Query Federation', description: 'Access external cloud lakehouse tables without physical ETL duplication.' },
      { name: 'Data Lake Objects (DLO) to DMO Mapping', description: 'Maps raw ingested schemas onto canonical Salesforce Customer 360 models.' },
      { name: 'Identity Resolution Rulesets', description: 'Merges duplicate profiles across systems into Unified Individuals.' },
      { name: 'Streaming & Batch Data Transforms', description: 'Cleanse, enrich, and aggregate records prior to downstream activation.' },
      { name: 'Real-Time Data Actions & Activation', description: 'Triggers automated actions and marketing campaigns instantly upon stream event ingestion.' },
      { name: 'Calculated Insights Engine', description: 'Computes metrics and machine learning features over harmonized DMOs.' },
    ],
    keyTakeaways: [
      'Always map a stable Primary Key and Event Time field on every Data Lake Object before creating Calculated Insights.',
      'Monitor Data Services Credits—frequent full-refresh batch streams consume significantly more credits than incremental or zero-copy syncs.',
      'Deleting a DMO field mapping fails if referenced by active Segments, Calculated Insights, or Tableau Semantic Models.',
      'Schedule identity resolution jobs during off-peak hours to minimize impact on real-time streaming ingestion throughput.',
      'Verify external cloud warehouse permissions and IP allowlists prior to setting up zero-copy integrations.',
      'Use incremental data streams wherever possible to avoid unnecessary full-table ingestion costs.',
      'Test data transformations in sandbox environments before deploying to production data spaces.',
      'Regularly review error records in ingestion run history to catch schema drift early.',
      'Maintain clear documentation of data lineage from raw DLOs to harmonized DMOs.',
      'Keep Runbook Atlas updated with team notes on data pipeline configurations.',
    ],
    limitations: [
      { title: 'Credit Consumption Spikes', detail: 'Full-table batch refreshes and complex hourly identity resolution rules can rapidly exhaust Data Services credits.', severity: 'high' },
      { title: 'Dependency Lock on Unmapping', detail: 'Fields actively used in Segments or Calculated Insights cannot be unmapped until downstream dependencies are removed.', severity: 'medium' },
    ],
    commands: [
      {
        id: 'd360_cmd_1',
        title: 'Query Data 360 DMO Records via Query API',
        syntax: 'sf api request rest /services/data/v63.0/ssot/queryv2 -X POST -d "<JSON>" --target-org <alias>',
        example: "sf api request rest '/services/data/v63.0/ssot/queryv2' -X POST --body '{\"sql\":\"SELECT ssot__Id__c FROM ssot__Individual__dlm LIMIT 10\"}' --target-org prod-d360",
        explanation: 'Runs a quick read verification directly against a Data 360 DMO table.',
        os: 'mac',
      },
      {
        id: 'd360_cmd_2',
        title: 'List Connected Data Kits in Org',
        syntax: 'sf org list metadata --metadata-type DataPackageKitDefinition --target-org <alias>',
        example: 'sf org list metadata --metadata-type DataPackageKitDefinition --target-org prod-d360',
        explanation: 'Verifies deployed Data Kits across sandbox and production environments.',
        os: 'mac',
      },
      {
        id: 'd360_cmd_3',
        title: 'Check Data Stream Status via CLI',
        syntax: 'sf data query --query "<SOQL>" --target-org <alias>',
        example: "sf data query --query \"SELECT Name, Status__c FROM DataStream__dlm\" --target-org prod-d360",
        explanation: 'Retrieves current execution status of active streams.',
        os: 'mac',
      },
      {
        id: 'd360_cmd_4',
        title: 'Inspect Calculated Insights Execution History',
        syntax: 'sf api request rest <endpoint> --target-org <alias>',
        example: "sf api request rest '/services/data/v63.0/ssot/calculated-insights' --target-org prod-d360",
        explanation: 'Checks status and run logs for calculated insights.',
        os: 'mac',
      },
    ],
    troubleshooting: [
      {
        id: 'd360_ts_1',
        symptom: 'Data Stream stays stuck in "Processing" or fails with Schema Mismatch',
        probableCause: 'Source table renamed/dropped a column or changed data type since stream creation.',
        steps: [
          'Open Data Streams -> Select affected stream -> Check Last Run Status message.',
          'Compare source schema column types against the DLO field definitions.',
          'Disable conflicting downstream transforms temporarily, refresh schema, and re-run incremental sync.',
        ],
      },
      {
        id: 'd360_ts_2',
        symptom: 'Zero-Copy external table returns 0 rows or authentication failure',
        probableCause: 'Expired OAuth/key-pair credentials or missing warehouse role grants on the external table.',
        steps: [
          'Test the connector under Data 360 Setup -> External Integrations.',
          'Verify the service role has SELECT permission on the exact database/schema in Snowflake or BigQuery.',
          'Check IP allowlist restrictions on the external cloud warehouse.',
        ],
      },
    ],
    logDirectories: [
      {
        id: 'd360_log_1',
        path: 'Data 360 -> Data Streams -> Run History',
        os: 'mac',
        purpose: 'Per-run record counts, error counts, and schema validation exceptions.',
        keyFiles: ['Ingestion Run Summary', 'Error Record Download'],
      },
      {
        id: 'd360_log_2',
        path: 'Data 360 -> Identity Resolution -> Processing History',
        os: 'mac',
        purpose: 'Shows consolidation rate, match counts, and rule failures.',
        keyFiles: ['Ruleset Run Log', 'Match Distribution Summary'],
      },
    ],
    helpLinks: [
      { title: 'Salesforce Data 360 Official Help', url: 'https://help.salesforce.com/s/', sourceType: 'official-doc', domain: 'help.salesforce.com' },
      { title: 'Data Cloud / Data 360 Developer Guide', url: 'https://developer.salesforce.com/docs/atlas.en-us.c360a_api.meta/c360a_api/c360a_getting_started_with_cdp.htm', sourceType: 'official-doc', domain: 'developer.salesforce.com' },
      { title: 'Salesforce Developers Official YouTube', url: 'https://www.youtube.com/@SalesforceDevelopers', sourceType: 'official-video', domain: 'youtube.com' },
    ],
    expectedBehavior: { status: 'by-design', summary: 'This behavior is standard and intended by design within current architecture specifications.' },
    mindMapBranches: [
      { label: 'Dependencies', category: 'dependencies', children: ['Data Cloud Admin', 'Source Connectors', 'Data Spaces'] },
      { label: 'Core Features', category: 'features', children: ['Zero-Copy Federation', 'DLO-to-DMO Mapping', 'Identity Resolution', 'Data Transforms'] },
      { label: 'Troubleshooting', category: 'troubleshooting', children: ['Schema Mismatch', 'Zero-Copy Auth Fail', 'Credit Spikes'] },
      { label: 'Log Locations', category: 'logs', children: ['Stream Run History', 'Identity Processing History'] },
    ],
    mermaidDiagram: `flowchart TD
  A["Raw Source (S3 / Snowflake / CRM)"] --> B["Data Stream (DLO)"]
  B --> C["Schema Mapping -> DMO"]
  C --> D["Identity Resolution & Transforms"]
  D --> E["Activation / Tableau Next / Agentforce"]
  B -. "Failure" .-> F["Check Run History & Schema Drift"]`,
    confidenceScore: {
      overall: 9,
      clarity: 9,
      grounding: 9,
      completeness: 9,
      rationale: 'Verified Data 360 architecture, REST Query API v2 syntax, and operational triage steps.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'preset',
    modelUsed: 'verified-starter',
    usedFallback: false,
    completedStepIds: [],
    createdAt: '2026-12-01T08:05:00.000Z',
    updatedAt: '2026-12-01T08:05:00.000Z',
  },
  {
    id: 'seed_salesforce_crm',
    ownerId: 'guest',
    product: 'Salesforce CRM',
    topic: 'Record-Triggered Flow Governor Limits & Error Triage',
    environmentScope: 'mac',
    summary:
      'Record-Triggered Flows automate Salesforce CRM business logic without Apex code, but every transaction shares strict multi-tenant governor limits (SOQL queries, DML statements, and CPU time). Keeping flows bulkified prevents batch upload failures.',
    dependencies: [
      { name: 'Flow Builder & Object Permissions', role: 'Running user or System Context access to queried/updated objects.', required: true },
      { name: 'Apex Debug Logs / Flow Interview Logs', role: 'Required to trace exact element failures and governor usage.', required: true },
    ],
    features: [
      { name: 'Fast Field Updates (Before-Save)', description: 'Updates fields on the triggering record up to 10x faster with zero extra DML cost.' },
      { name: 'Actions & Related Records (After-Save)', description: 'Updates related records, sends notifications, and invokes Apex/subflows.' },
      { name: 'Automatic Flow Bulkification', description: 'Batches compatible Get/Update elements across up to 200 records per transaction.' },
      { name: 'Asynchronous Path Execution', description: 'Offloads non-urgent DML operations to background scheduled queues.' },
      { name: 'Flow Trigger Explorer', description: 'Visualizes exact order of execution across multiple flows on a single object.' },
    ],
    keyTakeaways: [
      'Never place Get Records, Create, Update, or Delete elements inside a Loop—collect records into a Collection variable and run one DML after the loop.',
      'Always add strict Entry Conditions so Flows only fire when relevant fields actually change.',
      'Prefer Fast Field Updates (Before-Save) whenever you only modify fields on the triggering record.',
      'Use Flow Trigger Explorer to control exact execution order when multiple record-triggered flows exist on the same object.',
      'Monitor CPU time limits during complex nested loops and subflow invocations.',
      'Handle bulk data loads (Data Loader) with appropriate batch sizes and consider temporary deactivation of non-essential flows.',
      'Review failed flow interview records promptly in Salesforce Setup to diagnose runtime exceptions.',
      'Avoid circular flow triggers that update records which in turn re-trigger the same flow.',
      'Leverage custom labels and custom metadata types to parameterize flow filter criteria.',
      'Keep standard documentation updated in Runbook Atlas for team alignment.',
    ],
    limitations: [
      { title: '100 SOQL / 150 DML Per Transaction', detail: 'Synchronous transactions fail immediately with LimitException if combined Flows + Apex exceed 100 SOQL queries or 150 DML statements.', severity: 'high' },
      { title: '2,000 Executed Elements Limit', detail: 'A single Flow interview cannot execute more than 2,000 elements—large loops hit this quickly.', severity: 'high' },
      { title: '10-Second Synchronous CPU Timeout', detail: 'Complex nested loops and overlapping automations trigger APEX_CPU_TIME_LIMIT_EXCEEDED.', severity: 'medium' },
    ],
    commands: [
      {
        id: 'sf_cmd_1',
        title: 'Tail Live Apex & Flow Debug Logs',
        syntax: 'sf apex tail log --target-org <org-alias>',
        example: 'sf apex tail log --target-org prod-crm --color',
        explanation: 'Streams real-time transaction debug logs including FLOW_START_INTERVIEW and LIMIT_USAGE_FOR_NS.',
        os: 'mac',
      },
      {
        id: 'sf_cmd_2',
        title: 'Check Active Org Governor Usage & Limits',
        syntax: 'sf org list limits --target-org <org-alias>',
        example: 'sf org list limits --target-org prod-crm',
        explanation: 'Displays current daily API, async Apex, and platform event limit consumption.',
        os: 'mac',
      },
      {
        id: 'sf_cmd_3',
        title: 'Query Failed Flow Interviews via SOQL',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT Id, InterviewLabel, ErrorMessage FROM FlowInterviewLog WHERE Status = 'Failed'\" --target-org prod-crm",
        explanation: 'Retrieves error details for failed flow interviews.',
        os: 'mac',
      },
    ],
    troubleshooting: [
      {
        id: 'sf_ts_1',
        symptom: 'Batch Data Loader update fails with "Too many SOQL queries: 101"',
        probableCause: 'A Get Records element is placed inside a Loop or multiple overlapping Flows fire on the same object.',
        steps: [
          'Open the Flow Error Email and locate the failing Flow API Name and element.',
          'Inspect all Loop elements to ensure zero pink Data elements exist inside the loop.',
          'Check Flow Trigger Explorer on that object for redundant active Flows and consolidate entry criteria.',
        ],
        verificationCommand: 'sf apex tail log --target-org prod-crm',
      },
      {
        id: 'sf_ts_2',
        symptom: 'Flow fails with UNABLE_TO_LOCK_ROW during concurrent updates',
        probableCause: 'Multiple transactions updating child records that share the same high-volume parent Account.',
        steps: [
          'Move non-urgent parent rollups into an Asynchronous Path on the Flow.',
          'Reduce Data Loader batch size from 200 to 50 and switch to Serial Mode for bulk imports.',
        ],
      },
    ],
    logDirectories: [
      {
        id: 'sf_log_1',
        path: 'Setup -> Environments -> Logs -> Debug Logs',
        os: 'mac',
        purpose: 'Captures detailed Flow interview execution traces and per-transaction governor usage.',
        keyFiles: ['ApexLog (Workflow: FINE, ApexCode: DEBUG)'],
      },
      {
        id: 'sf_log_2',
        path: 'Setup -> Process Automation -> Paused and Failed Flow Interviews',
        os: 'mac',
        purpose: 'Lists failed screen and autolaunched interviews with step-by-step error state.',
        keyFiles: ['Failed Flow Interview Record'],
      },
    ],
    helpLinks: [
      { title: 'Salesforce Flow Limits and Considerations', url: 'https://help.salesforce.com/s/articleView?id=sf.flow_considerations_limit.htm&type=5', sourceType: 'official-doc', domain: 'help.salesforce.com' },
      { title: 'Trailhead: Record-Triggered Flows Best Practices', url: 'https://trailhead.salesforce.com/', sourceType: 'help-article', domain: 'trailhead.salesforce.com' },
      { title: 'Salesforce Admins Official YouTube', url: 'https://www.youtube.com/@SalesforceAdmins', sourceType: 'official-video', domain: 'youtube.com' },
    ],
    expectedBehavior: { status: 'by-design', summary: 'This behavior is standard and intended by design within current architecture specifications.' },
    mindMapBranches: [
      { label: 'Dependencies', category: 'dependencies', children: ['Object Permissions', 'Debug Trace Flags', 'Entry Conditions'] },
      { label: 'Core Features', category: 'features', children: ['Before-Save Fast Updates', 'After-Save Related DML', 'Async Paths'] },
      { label: 'Limitations', category: 'limitations', children: ['100 SOQL Limit', '150 DML Limit', '2,000 Elements', '10s CPU Limit'] },
      { label: 'Troubleshooting', category: 'troubleshooting', children: ['SOQL 101 in Loops', 'Row Lock Contention', 'Trigger Explorer'] },
    ],
    mermaidDiagram: `flowchart TD
  A["CRM Record Save"] --> B["Entry Conditions Met?"]
  B -- No --> Z["Skip Flow (0 Cost)"]
  B -- Yes --> C{"Same Record Only?"}
  C -- Yes --> D["Before-Save Fast Field Update"]
  C -- No --> E["After-Save Bulkified Collection DML"]
  E --> F{"Limit Error?"}
  F -- "SOQL 101" --> G["Remove Data Element from Loop"]
  F -- "Row Lock" --> H["Move Parent Update to Async Path"]`,
    confidenceScore: {
      overall: 9,
      clarity: 10,
      grounding: 9,
      completeness: 9,
      rationale: 'Aligned with official Salesforce Flow governor limits, bulkification architecture, and CLI diagnostics.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'preset',
    modelUsed: 'verified-starter',
    usedFallback: false,
    completedStepIds: [],
    createdAt: '2026-12-01T08:10:00.000Z',
    updatedAt: '2026-12-01T08:10:00.000Z',
  },
  {
    id: 'seed_sf_platform_admin',
    ownerId: 'guest',
    product: 'Salesforce Platform Admin',
    topic: 'Permission Set Groups, SSO & Login Audit Diagnostics',
    environmentScope: 'mac',
    summary:
      'Modern Salesforce administration uses a minimum-access Profile combined with modular Permission Sets and Permission Set Groups (PSGs) for least-privilege access, paired with SAML/OIDC Single Sign-On and Login History auditing for enterprise security.',
    dependencies: [
      { name: 'My Domain Enabled', role: 'Required for SAML 2.0 SSO, Login Discovery, and Lightning Experience.', required: true },
      { name: 'Identity Provider (Okta / Entra ID)', role: 'Issues SAML assertions and enforces corporate MFA policies.', required: true },
    ],
    features: [
      { name: 'Permission Set Groups & Muting', description: 'Bundles job-function permissions and lets admins mute specific rights without cloning profiles.' },
      { name: 'SAML Assertion Validator', description: 'Decodes and validates live SAML XML responses directly inside Salesforce Setup.' },
      { name: 'Setup Audit Trail & Login History', description: 'Tracks 6 months of metadata changes and login attempts across IP, TLS, and auth method.' },
      { name: 'Delegated Administration', description: 'Grants specific administrative rights to non-admin users securely.' },
      { name: 'Session Security Policies', description: 'Enforces high-assurance sessions and restricts session timeouts.' },
    ],
    keyTakeaways: [
      'Follow Salesforce’s least-privilege standard: keep Profiles minimal and grant object/app access through Permission Set Groups.',
      'Always keep one Break-Glass System Administrator excluded from SAML-only login requirements to prevent full org lockout.',
      'A Muting Permission Set inside a PSG removes a permission ONLY from that PSG—not from standalone Permission Sets assigned directly to the user.',
      'Regularly audit login history to detect unusual geographic login locations or failed multi-factor authentication attempts.',
      'Verify SAML certificate expiration dates well in advance to prevent sudden SSO login outages for all corporate users.',
      'Use Setup Audit Trail exports monthly for compliance reporting and security tracking.',
      'Test permission set group recalculations in sandbox environments prior to production rollout.',
      'Ensure API-only users have distinct profiles and limited OAuth scopes.',
      'Enforce password complexity and IP restriction ranges at the profile or permission set level.',
      'Document all custom permission set structures in Runbook Atlas for team reference.',
    ],
    limitations: [
      { title: 'PSG Recalculation Delay', detail: 'Heavy Permission Set Group updates enter "Updating" state briefly; users may see temporary access lag until status returns to Updated.', severity: 'medium' },
      { title: 'Setup Audit Trail Retention', detail: 'Standard orgs retain 180 days of Setup Audit Trail; archive monthly via API for compliance.', severity: 'medium' },
    ],
    commands: [
      {
        id: 'spa_cmd_1',
        title: 'Query Recent Failed User Logins',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT UserId, LoginTime, SourceIp, Status, Application FROM LoginHistory WHERE Status != 'Success' ORDER BY LoginTime DESC LIMIT 20\" --target-org prod-crm",
        explanation: 'Retrieves the latest failed authentication attempts with exact status codes and source IPs.',
        os: 'mac',
      },
      {
        id: 'spa_cmd_2',
        title: 'Inspect Recent Setup Audit Trail Changes',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT Action, Section, Display, CreatedDate, CreatedBy.Username FROM SetupAuditTrail ORDER BY CreatedDate DESC LIMIT 15\" --target-org prod-crm",
        explanation: 'Quickly identifies who changed a permission set, SSO config, or sharing rule.',
        os: 'mac',
      },
      {
        id: 'spa_cmd_3',
        title: 'List Active Permission Set Groups via CLI',
        syntax: 'sf data query --query "<SOQL>" --target-org <org-alias>',
        example: "sf data query --query \"SELECT Id, MasterLabel, Status FROM PermissionSetGroup\" --target-org prod-crm",
        explanation: 'Checks status of permission set groups in the org.',
        os: 'mac',
      },
    ],
    troubleshooting: [
      {
        id: 'spa_ts_1',
        symptom: 'SSO login fails with "Single Sign-On Error" or "Invalid Assertion"',
        probableCause: 'Expired IdP signing certificate, clock skew, or mismatched Federation ID on the User record.',
        steps: [
          'Open Setup -> Single Sign-On Settings -> click SAML Assertion Validator.',
          'Verify Subject/Federation ID matches User.FederationIdentifier (case-sensitive in some setups).',
          'Check Identity Provider certificate expiration date and Entity ID match.',
        ],
      },
      {
        id: 'spa_ts_2',
        symptom: 'User still has access after Muting Permission Set was applied',
        probableCause: 'Permission is granted elsewhere via the user’s Profile or another direct Permission Set.',
        steps: [
          'Open User -> View Summary (User Access Summary) to trace every source granting that permission.',
          'Remove redundant direct Permission Set assignments or strip the right from the base Profile.',
        ],
      },
    ],
    logDirectories: [
      {
        id: 'spa_log_1',
        path: 'Setup -> Identity -> Login History',
        os: 'mac',
        purpose: 'Audit SSO, MFA, OAuth, and IP restriction login outcomes.',
        keyFiles: ['LoginHistory CSV Export'],
      },
      {
        id: 'spa_log_2',
        path: 'Setup -> Security -> View Setup Audit Trail',
        os: 'mac',
        purpose: 'Chronological record of admin configuration and permission changes.',
        keyFiles: ['SetupAuditTrail CSV'],
      },
    ],
    helpLinks: [
      { title: 'Permission Set Groups Official Guide', url: 'https://help.salesforce.com/s/articleView?id=sf.perm_set_groups.htm&type=5', sourceType: 'official-doc', domain: 'help.salesforce.com' },
      { title: 'Troubleshoot SAML Single Sign-On', url: 'https://help.salesforce.com/s/articleView?id=sf.sso_saml_validation.htm&type=5', sourceType: 'help-article', domain: 'help.salesforce.com' },
      { title: 'Salesforce Admins YouTube Channel', url: 'https://www.youtube.com/@SalesforceAdmins', sourceType: 'official-video', domain: 'youtube.com' },
    ],
    expectedBehavior: { status: 'by-design', summary: 'This behavior is standard and intended by design within current architecture specifications.' },
    mindMapBranches: [
      { label: 'Dependencies', category: 'dependencies', children: ['My Domain', 'Corporate IdP', 'Break-Glass Admin'] },
      { label: 'Core Features', category: 'features', children: ['Permission Set Groups', 'Muting Sets', 'SAML Validator', 'Audit Trail'] },
      { label: 'Troubleshooting', category: 'troubleshooting', children: ['SAML Cert Expiry', 'Federation ID Mismatch', 'Access Summary Trace'] },
      { label: 'Log Locations', category: 'logs', children: ['Login History', 'Setup Audit Trail'] },
    ],
    mermaidDiagram: `flowchart TD
  A["User Attempts Login"] --> B["My Domain -> Corporate IdP (SAML)"]
  B --> C{"SAML Valid?"}
  C -- No --> D["Run SAML Assertion Validator"]
  C -- Yes --> E["Evaluate Base Profile + PSGs"]
  E --> F{"Access Denied?"}
  F -- Yes --> G["Inspect User Access Summary & Muting Sets"]
  F -- No --> H["Session Granted & Logged in LoginHistory"]`,
    confidenceScore: {
      overall: 9,
      clarity: 9,
      grounding: 9,
      completeness: 9,
      rationale: 'Covers Salesforce least-privilege PSG governance, SAML validation, and verified SOQL audit queries.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'preset',
    modelUsed: 'verified-starter',
    usedFallback: false,
    completedStepIds: [],
    createdAt: '2026-12-01T08:15:00.000Z',
    updatedAt: '2026-12-01T08:15:00.000Z',
  },
  {
    id: 'seed_linux_systemd',
    ownerId: 'guest',
    product: 'Linux',
    topic: 'systemd Service Crashes & Journalctl Root-Cause Triage',
    environmentScope: 'linux',
    summary:
      'systemd manages background daemons, startup order, and process restarts on modern enterprise Linux distributions (RHEL, Ubuntu, Debian). Pairing systemctl with journalctl pinpoints exit codes, OOM kills, and config errors in seconds.',
    dependencies: [
      { name: 'systemd Init (PID 1)', role: 'Controls unit lifecycles, socket activation, and cgroup limits.', required: true },
      { name: 'systemd-journald', role: 'Collects structured kernel, service stdout/stderr, and syslog events.', required: true },
      { name: 'sudo / adm / systemd-journal Group', role: 'Required to inspect system unit logs and restart daemons.', required: true },
    ],
    features: [
      { name: 'Unit Dependency Graph', description: 'Enforces deterministic startup ordering with Requires= and After= directives.' },
      { name: 'Structured Binary Journal', description: 'Filters logs cleanly by unit, priority level, boot ID, and time window.' },
      { name: 'Resource Isolation (cgroups v2)', description: 'Applies MemoryMax and CPUQuota limits directly per service unit.' },
      { name: 'Socket Activation', description: 'Spawns daemons on-demand when client connection requests arrive on network sockets.' },
      { name: 'Automatic Restart Policies', description: 'Configures robust restart-on-failure behavior with exponential backoff timers.' },
    ],
    keyTakeaways: [
      'Always run `systemctl daemon-reload` after editing any `.service` unit file, or systemd will ignore your changes.',
      'Use `systemctl edit <service>` drop-in overrides in `/etc/systemd/system/<service>.service.d/` instead of modifying vendor units in `/usr/lib/systemd/system/`.',
      'Exit code `137` (SIGKILL) almost always indicates an Out-Of-Memory (OOM) kill—confirm immediately via `dmesg -T | grep -i oom`.',
      'Check port collisions using `ss -tulpn | grep :<port>` before troubleshooting failing network daemons.',
      'Use `journalctl -u <unit> -p err..emerg` to filter out verbose info and debug logs during critical incident triage.',
      'Verify service unit syntax with `systemd-analyze verify` prior to restarting production daemons.',
      'Ensure volatile journal logs are configured for persistence in `/etc/systemd/journald.conf` (`Storage=persistent`) across reboots.',
      'Use `systemctl reset-failed` to clear error states when a service exceeds its `StartLimitBurst` threshold.',
      'Monitor cgroup memory consumption regularly to prevent unexpected service termination under peak workloads.',
      'Document custom systemd service configurations in Runbook Atlas for operational team reference.',
    ],
    limitations: [
      { title: 'Volatile Journal Default', detail: 'On minimal images without `/var/log/journal`, logs live in RAM (`/run/log/journal`) and disappear after reboot.', severity: 'high' },
      { title: 'Restart Loop Lockout', detail: 'Repeated rapid crashes hit `StartLimitBurst` and halt restarts until `systemctl reset-failed` is executed.', severity: 'medium' },
    ],
    commands: [
      {
        id: 'lin_cmd_1',
        title: 'Inspect Service State & Recent Exit Code',
        syntax: 'systemctl status <unit> --no-pager -l',
        example: 'systemctl status nginx.service --no-pager -l',
        explanation: 'Displays active state, PID, cgroup memory usage, and the last 10 log lines.',
        os: 'linux',
      },
      {
        id: 'lin_cmd_2',
        title: 'Filter Unit Errors Across Time Window',
        syntax: 'journalctl -u <unit> -p err..emerg --since "<window>" --no-pager',
        example: 'journalctl -u tableau-server.service -p err..emerg --since "1 hour ago" --no-pager',
        explanation: 'Isolates high-severity error entries for a specific unit without scrolling noisy info logs.',
        os: 'linux',
      },
      {
        id: 'lin_cmd_3',
        title: 'Validate Unit File Syntax & Reload Safely',
        syntax: 'systemd-analyze verify <unit> && sudo systemctl daemon-reload',
        example: 'systemd-analyze verify /etc/systemd/system/myapp.service && sudo systemctl daemon-reload',
        explanation: 'Catches invalid directives or missing executables before restarting production daemons.',
        os: 'linux',
      },
      {
        id: 'lin_cmd_4',
        title: 'Check Port Binding Collisions',
        syntax: 'ss -tulpn | grep :<port>',
        example: 'ss -tulpn | grep :8080',
        explanation: 'Identifies conflicting processes occupying required TCP ports.',
        os: 'linux',
      },
    ],
    troubleshooting: [
      {
        id: 'lin_ts_1',
        symptom: 'Service immediately enters "failed (Result: exit-code)" on start',
        probableCause: 'Bad config syntax, missing executable permissions, SELinux/AppArmor denial, or port already bound.',
        steps: [
          'Run `journalctl -u <service> -n 50 --no-pager` to capture the exact stderr error.',
          'Check port collisions with `ss -tulpn | grep :<port>`.',
          'Verify file ownership and SELinux audit logs (`/var/log/audit/audit.log` on RHEL).',
        ],
        verificationCommand: 'systemctl is-active <service>',
      },
      {
        id: 'lin_ts_2',
        symptom: 'Service dies silently under load with status=9/KILL or 137',
        probableCause: 'Kernel OOM Killer or systemd cgroup MemoryMax limit terminated the process.',
        steps: [
          'Check kernel ring buffer with `dmesg -T | grep -iE "oom|killed process"`.',
          'Inspect cgroup limits with `systemctl show <service> -p MemoryCurrent -p MemoryMax`.',
          'Raise `MemoryMax` via drop-in override or fix application memory leak.',
        ],
      },
    ],
    logDirectories: [
      {
        id: 'lin_log_1',
        path: '/var/log/journal/',
        os: 'linux',
        purpose: 'Persistent binary systemd journal logs (query via journalctl).',
        keyFiles: ['system.journal', 'user-*.journal'],
      },
      {
        id: 'lin_log_2',
        path: '/var/log/',
        os: 'linux',
        purpose: 'Traditional text syslog, auth, and kernel diagnostic logs.',
        keyFiles: ['syslog / messages', 'auth.log / secure', 'kern.log'],
      },
      {
        id: 'lin_log_3',
        path: '/etc/systemd/system/',
        os: 'linux',
        purpose: 'Administrator custom unit files and drop-in override directories.',
        keyFiles: ['*.service', '*.service.d/override.conf'],
      },
    ],
    helpLinks: [
      { title: 'systemd Official Documentation (freedesktop.org)', url: 'https://www.freedesktop.org/wiki/Software/systemd/', sourceType: 'official-doc', domain: 'freedesktop.org' },
      { title: 'journalctl Linux Manual Page (man7.org)', url: 'https://man7.org/linux/man-pages/man1/journalctl.1.html', sourceType: 'official-doc', domain: 'man7.org' },
      { title: 'Red Hat Enterprise Linux systemd Guide', url: 'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/', sourceType: 'help-article', domain: 'docs.redhat.com' },
    ],
    expectedBehavior: { status: 'by-design', summary: 'This behavior is standard and intended by design within current architecture specifications.' },
    mindMapBranches: [
      { label: 'Dependencies', category: 'dependencies', children: ['PID 1 systemd', 'journald', 'sudo / adm group'] },
      { label: 'Key Commands', category: 'commands', children: ['systemctl status', 'journalctl -u', 'systemd-analyze verify', 'ss -tulpn'] },
      { label: 'Troubleshooting', category: 'troubleshooting', children: ['Exit Code 137 (OOM)', 'Port Collision', 'StartLimitBurst'] },
      { label: 'Log Directories', category: 'logs', children: ['/var/log/journal/', '/var/log/syslog', '/etc/systemd/system/'] },
    ],
    mermaidDiagram: `flowchart TD
  A["Service Alert Fired"] --> B["Run systemctl status <unit>"]
  B --> C{"Exit Code 137 / OOM?"}
  C -- Yes --> D["Inspect dmesg & cgroup MemoryMax"]
  C -- No --> E["Run journalctl -u <unit> -p err"]
  E --> F["Check Port Collision (ss) & Config Syntax"]
  F --> G["Apply Drop-In Override -> daemon-reload -> restart"]`,
    confidenceScore: {
      overall: 10,
      clarity: 10,
      grounding: 10,
      completeness: 10,
      rationale: 'Standard POSIX/systemd commands, exact log directories, and authoritative man7/freedesktop references.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'preset',
    modelUsed: 'verified-starter',
    usedFallback: false,
    completedStepIds: [],
    createdAt: '2026-12-01T08:20:00.000Z',
    updatedAt: '2026-12-01T08:20:00.000Z',
  },
];

export const SEED_TEMPLATES: CustomerTemplate[] = [
  {
    id: 'tpl_email_triage',
    ownerId: 'guest',
    name: 'Initial Triage & Root-Cause Update',
    channel: 'email',
    category: 'General Support',
    body: `Hi {{customer_name}},

Thank you for reaching out regarding {{product}} ({{topic}}).

Here is a brief summary of what is happening:
{{summary}}

Recommended Next Step:
{{next_step}}

Official Reference Documentation:
{{official_link}}

Please let me know once you have completed the check above or if you can share the exact error timestamp/log snippet so we can assist further.

Best regards,
{{agent_name}}`,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'tpl_email_clarify',
    ownerId: 'guest',
    name: 'Request Missing Context (No Guesswork)',
    channel: 'email',
    category: 'Salesforce / Tableau',
    body: `Hi {{customer_name}},

To give you an accurate fix for {{product}} ({{topic}}) without guesswork, could you please share the following details?

1. Environment / Edition (e.g., Production vs. Sandbox, OS version, or Data Space name)
2. Exact error message or screenshot/log excerpt with timestamp
3. Recent permission, schema, or automation changes before the issue started

Next Step on Our End:
{{next_step}}

Once you reply with these details, we will provide the exact verified remediation steps right away.

Best regards,
{{agent_name}}`,
    createdAt: '2026-12-01T09:05:00.000Z',
    updatedAt: '2026-12-01T09:05:00.000Z',
  },
  {
    id: 'tpl_chat_quick',
    ownerId: 'guest',
    name: 'Concise Live Chat Resolution',
    channel: 'chat',
    category: 'General Support',
    body: `Hi {{customer_name}} — for {{product}} ({{topic}}): {{summary}} Next step: {{next_step}} Official guide: {{official_link}}`,
    createdAt: '2026-12-01T09:10:00.000Z',
    updatedAt: '2026-12-01T09:10:00.000Z',
  },
  {
    id: 'tpl_chat_logs',
    ownerId: 'guest',
    name: 'Chat Request for Diagnostic Logs',
    channel: 'chat',
    category: 'Escalation',
    body: `Hi {{customer_name}}, to verify the exact root cause on {{product}} ({{topic}}) for {{ticket_id}}, please share the recent error log snippet and environment details. Once received, I will check it right away.`,
    createdAt: '2026-12-01T09:15:00.000Z',
    updatedAt: '2026-12-01T09:15:00.000Z',
  },
];
