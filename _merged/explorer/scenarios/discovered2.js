/* Flows discovered from the notes: Cloud, Delivery, Security, AI, Web */
(function(){const add=(t,l)=>{(window.SCENARIOS[t]=window.SCENARIOS[t]||[]).push(...l);};
add("aws",[
{id:"orders",title:"Event-driven order processing",sub:"API → SQS → Lambda → DynamoDB → EventBridge → SNS",
 overview:"An order API accepts the request fast, puts it on a queue and returns 202. A Lambda consumes in batches, writes the order, publishes an event, and downstream services react. Failures retry and land in a dead-letter queue instead of being lost.",
 props:[["Decoupling","SQS buffers spikes"],["Retries","visibility timeout + maxReceiveCount 3 → DLQ"],["Idempotency","conditional put on orderId"],["Fan-out","EventBridge rules → SNS, other services"]],
 notes:["aws/03-aws-scenarios.md","aws/02-aws-services.md"],
 nodes:{cli:{k:"laptop",l:"Shop frontend",s:"",p:[5,50]},api:{k:"lb",g:"APIGW",l:"API Gateway",s:"POST /orders",p:[24,20]},q:{k:"bucket",g:"SQS",l:"orders queue",s:"+ DLQ",p:[44,70]},fn:{k:"func",l:"Lambda",s:"process-order",p:[62,25]},ddb:{k:"db",l:"DynamoDB",s:"Orders",p:[82,80]},eb:{k:"cloud",g:"EB",l:"EventBridge",s:"OrderPlaced",p:[95,30]}},
 steps:[
  {t:"Accept fast",s:"202 Accepted",d:"API Gateway sends the body straight to SQS (service integration, no Lambda in the hot path) and returns 202 with an order ID.",m:[["cli","api","HTTPS","POST /orders {items:[…]}","",[],0],["api","q","SQS","SendMessage orderId=ord_81f","",[],15],["api","cli","HTTPS","202 Accepted {orderId: ord_81f}","",[],5]]},
  {t:"Consume in batches",s:"Event source mapping",d:"Lambda polls SQS and receives up to 10 messages. While processing, they are invisible to other consumers.",m:[["fn","q","POLL","ReceiveMessage (batch 10)","",[],200],["q","fn","SQS","3 messages, visibility timeout 60 s","",[],10]]},
  {t:"Write once",s:"Idempotent",d:"SQS is at-least-once, so the same order can arrive twice. A conditional put makes the second write a no-op.",tip:"Without idempotency a retried message charges or ships twice.",m:[["fn","ddb","PUT","PutItem ord_81f IF attribute_not_exists(orderId)","",[],8],["ddb","fn","OK","Written","",[],5]]},
  {t:"Publish the event",s:"Fan-out",d:"The function emits OrderPlaced. Rules route it to email, inventory and analytics independently.",m:[["fn","eb","EVENT","PutEvents OrderPlaced ord_81f","",[],10],["fn","q","DELETE","DeleteMessageBatch (success)","",[],10]]},
  {t:"A poison message",s:"Into the DLQ",d:"One malformed message fails every time. After 3 receives SQS moves it to the DLQ and an alarm fires; the rest keep flowing.",tip:"Use ReportBatchItemFailures so one bad message doesn't make the whole batch retry.",m:[["q","fn","SQS","msg 7 (receive #3)","",[],60000],["fn","q","FAIL","batchItemFailures [7]","",[],5],["q","q","DLQ","Moved to orders-dlq; alarm ApproximateNumberOfMessagesVisible > 0","",[],1]]}
 ]},
{id:"dr",title:"Cross-region disaster recovery",sub:"Route 53 health check → failover → promote replica",
 overview:"Primary region us-east-1 fails. Route 53 health checks notice, DNS fails over to the standby in us-west-2, and the cross-region read replica is promoted to a writable database. Watch where RPO and RTO come from.",
 props:[["Pattern","warm standby"],["RPO","replica lag (seconds)"],["RTO","detection + DNS TTL + promotion (minutes)"],["Test","game days, not hope"]],
 notes:["aws/02-aws-services.md","aws/03-aws-scenarios.md","cloud/cloud_handbook.md"],
 nodes:{user:{k:"user",l:"Users",s:"",p:[5,50]},r53:{k:"dns",l:"Route 53",s:"failover records TTL 60",p:[28,20]},pri:{k:"lb",l:"us-east-1",s:"ALB + app",p:[56,15]},sec:{k:"lb",l:"us-west-2",s:"ALB + app (scaled down)",p:[56,85]},dbp:{k:"db",l:"Aurora primary",s:"us-east-1",p:[90,25]},dbs:{k:"db",l:"Replica",s:"us-west-2",p:[90,80]}},
 steps:[
  {t:"Normal",s:"Primary serves",d:"Route 53 answers with the primary record while its health check passes. The database replicates asynchronously to the other region.",m:[["user","r53","DNS","shop.example.com?","",[],0],["r53","user","DNS","A → us-east-1 ALB","",[],5],["dbp","dbs","REPL","Storage-level replication (lag ~1 s)","",[],1000]]},
  {t:"Region fails",s:"Health checks fail",d:"Health checkers in several locations get no response for 3 consecutive checks.",m:[["r53","pri","HTTP","GET /health → timeout ×3","",[],30000],["r53","r53","STATE","Primary unhealthy → secondary record","",[],1]]},
  {t:"DNS fails over",s:"After TTL",d:"New lookups get us-west-2. Clients with cached answers keep trying east until their TTL expires.",tip:"A 60 s TTL is pointless if clients or JVMs cache DNS forever. Check networkaddress.cache.ttl.",m:[["user","r53","DNS","shop.example.com?","",[],60000],["r53","user","DNS","A → us-west-2 ALB","",[],5]]},
  {t:"Promote the database",s:"Read-only → writable",d:"Writes fail until the replica is promoted (manually or by automation). Anything not yet replicated is lost: that is the RPO.",m:[["sec","dbs","SQL","INSERT … → read-only error","",[],1000],["sec","dbs","API","failover-global-cluster / promote-read-replica","",[],120000],["dbs","sec","OK","Writer in us-west-2","",[],1000]]},
  {t:"Scale up",s:"Absorb full traffic",d:"The standby's Auto Scaling group scales out to full size. The incident is over when it is stable; failing back later is its own planned change.",m:[["sec","sec","SCALE","ASG desired 2 → 12","",[],300000],["user","sec","HTTPS","Orders flowing","",[],1]]}
 ]}
]);
add("azure",[
{id:"peer",title:"Hub-spoke peering with gateway transit",sub:"spoke → hub firewall → VPN gateway → on-prem",
 overview:"A spoke VNet reaches on-premises through the hub's VPN gateway, with all traffic forced through Azure Firewall by a UDR. Peering is non-transitive, so every hop needs its own setting.",
 props:[["Peering","non-transitive"],["Spoke side","Use remote gateways"],["Hub side","Allow gateway transit"],["Forced route","UDR 0.0.0.0/0 and 10.10.0.0/16 → firewall"]],
 notes:["azure/azure_handbook.md","azure/az104_exam_handbook.md"],
 nodes:{vm:{k:"server",l:"Spoke VM",s:"10.2.1.4",p:[5,60]},udr:{k:"router",g:"UDR",l:"Route table",s:"→ 10.0.1.4",p:[26,20]},fw:{k:"firewall",l:"Azure Firewall",s:"hub 10.0.1.4",p:[50,60]},gw:{k:"router",l:"VPN gateway",s:"hub",p:[74,20]},op:{k:"server",l:"On-prem server",s:"10.10.5.20",p:[95,65]}},
 steps:[
  {t:"Route lookup",s:"UDR wins",d:"The packet to on-prem matches the UDR. At an equal prefix length a user-defined route beats the BGP route learned from the gateway, so the packet goes to the firewall.",m:[["vm","udr","ROUTE","dst 10.10.5.20 → next hop 10.0.1.4 (VirtualAppliance)","",[],0]]},
  {t:"Cross the peering",s:"Spoke → hub",d:"Peering carries it to the firewall. The firewall applies network rules and allows TCP 1433.",m:[["udr","fw","IP","10.2.1.4 → 10.10.5.20 :1433","",[],1],["fw","fw","RULE","allow spoke-to-onprem-sql","",[],1]]},
  {t:"Through the gateway",s:"Gateway transit",d:"The firewall subnet's routes send it to the VPN gateway, over IPsec to on-prem.",m:[["fw","gw","IP","→ 10.10.5.20","",[],1],["gw","op","ESP","IPsec tunnel","",[],12]]},
  {t:"The return path",s:"Symmetry matters",d:"On-prem learns 10.2.0.0/16 via BGP. The GatewaySubnet needs a UDR sending spoke ranges back via the firewall, or replies bypass it and the stateful firewall drops the flow.",tip:"Asymmetric routing is the classic hub-spoke bug: SYN goes through the firewall, SYN-ACK doesn't, connection never completes.",m:[["op","gw","ESP","reply → 10.2.1.4","",[],12],["gw","fw","IP","GatewaySubnet UDR 10.2.0.0/16 → firewall","",[],1],["fw","vm","IP","Reply delivered (state matched)","",[],1]]}
 ]},
{id:"asr",title:"Azure Site Recovery failover",sub:"continuous replication → recovery point → failover → commit",
 overview:"VMs in Central India replicate to South India. During a regional outage you fail over to a recovery point; ASR creates VMs in the target region from replicated disks and attaches them to the pre-mapped network.",
 props:[["RPO","seconds to minutes (crash-consistent)"],["App-consistent","snapshots every 1–4 h"],["Test","test failover into an isolated VNet"],["After","commit, then re-protect for failback"]],
 notes:["azure/azure_handbook.md","azure/az305_exam_handbook.md"],
 nodes:{vm:{k:"server",l:"Source VM",s:"Central India",p:[5,40]},cache:{k:"bucket",l:"Cache storage",s:"source region",p:[30,85]},vault:{k:"vault",g:"RSV",l:"Recovery vault",s:"South India",p:[52,20]},disk:{k:"disk",l:"Replica disks",s:"South India",p:[74,80]},tvm:{k:"server",l:"Failed-over VM",s:"South India",p:[95,35]}},
 steps:[
  {t:"Continuous replication",s:"Changes shipped",d:"The Mobility extension captures disk writes, sends them to a cache storage account, and ASR applies them to replica disks in the target region.",m:[["vm","cache","REPL","Changed blocks","",[],0],["cache","disk","REPL","Apply to replica disks","",[],30000],["vault","vault","POINT","Recovery points every 5 min; app-consistent every 1 h","",[],1]]},
  {t:"Outage",s:"Decide",d:"Central India is down. You trigger failover, choosing the latest point (lowest RPO) or latest app-consistent (safer for databases).",m:[["vault","vault","CMD","Failover → recovery point 'Latest processed'","",[],600000]]},
  {t:"Create target VMs",s:"From replica disks",d:"ASR creates the VM from replica disks in the mapped VNet and subnet. IPs follow your network mapping.",tip:"DNS, load balancer and app config pointing at old IPs are what usually break after a 'successful' failover. Rehearse with test failovers.",m:[["vault","disk","SNAP","Prepare disks at chosen point","",[],60000],["disk","tvm","CREATE","VM created, booted","",[],180000]]},
  {t:"Commit and re-protect",s:"Close the loop",d:"Commit discards other recovery points. Re-protect starts replication back the other way so you can fail back later.",m:[["vault","tvm","COMMIT","Commit failover","",[],60000],["tvm","vault","REPL","Re-protect → replicate to Central India","",[],600000]]}
 ]}
]);
add("iac",[
{id:"drift",title:"Drift detection and terraform import",sub:"manual change → plan shows drift → import unmanaged resource",
 overview:"Someone edits an NSG in the portal and creates a storage account by hand. A scheduled plan detects the drift; the team either reverts it with apply or brings the change into code; the hand-made resource is adopted with an import block.",
 props:[["Detect","terraform plan -detailed-exitcode (2 = changes)"],["Refresh","plan reads real state"],["Adopt","import { to=… id=… } (TF 1.5+)"],["Prevent","RBAC + Azure Policy, no portal writes"]],
 notes:["terraform-azure-notes/terraform_azure_notes.md","cicd-pipelines/04-iac.md"],
 nodes:{ops:{k:"user",l:"Someone in the portal",s:"",p:[5,20]},cloud:{k:"cloud",l:"Azure",s:"real resources",p:[34,55]},job:{k:"pipeline",l:"Nightly plan",s:"",p:[62,20]},st:{k:"bucket",l:"State",s:"tfstate blob",p:[62,90]},repo:{k:"repo",l:"IaC repo",s:"",p:[94,55]}},
 steps:[
  {t:"Out-of-band changes",s:"Not in code",d:"An NSG rule opening 3389 to the internet is added by hand, and a storage account created manually.",m:[["ops","cloud","PORTAL","NSG rule allow-rdp *:3389","",[],0],["ops","cloud","PORTAL","Create storage account stlogs01","",[],60000]]},
  {t:"Scheduled plan",s:"Exit code 2",d:"The plan refreshes managed resources and diffs them against code. The NSG rule shows as to-be-removed. The new storage account is invisible: Terraform only sees what is in state.",tip:"Drift detection never finds resources Terraform doesn't manage. Pair it with Azure Resource Graph or Policy reports.",m:[["job","st","READ","Load state","",[],0],["job","cloud","REFRESH","Read NSG, VNet, … (managed only)","",[],20000],["job","job","DIFF","~ nsg-web: - security_rule allow-rdp → exit 2","",[],1],["job","repo","ISSUE","Drift alert opened","",[],1000]]},
  {t:"Decide",s:"Revert or codify",d:"RDP to the internet is wrong, so apply reverts it. If the change were right, it would be added to code instead.",m:[["job","cloud","APPLY","Remove allow-rdp","",[],10000]]},
  {t:"Import the storage account",s:"Adopt, don't recreate",d:"An import block plus a resource block lets plan show 'will be imported' with no destruction. Apply records it in state.",f:[["Code","import { to = azurerm_storage_account.logs\n  id = \"/subscriptions/…/stlogs01\" }"],["Generate","terraform plan -generate-config-out=gen.tf"]],m:[["repo","job","PR","import block + resource","",[],3600000],["job","cloud","READ","Read stlogs01","",[],1000],["job","st","WRITE","1 imported, 0 added, 0 changed, 0 destroyed","",[],500]]}
 ]}
]);
add("cicd",[
{id:"dbmig",title:"Database migration in the pipeline",sub:"expand → deploy → contract",
 overview:"Renaming a column without downtime. Old and new app versions run side by side during a rolling deploy, so the schema must work for both. Expand first, deploy, backfill, then contract in a later release.",
 props:[["Pattern","expand / contract (parallel change)"],["Run","migration job before the deploy, once"],["Locks","online DDL, small batches"],["Rollback","app rollback must still work with the expanded schema"]],
 notes:["cicd-pipelines/03-deployments.md","cicd-pipelines/07-troubleshooting.md"],
 nodes:{pipe:{k:"pipeline",l:"Pipeline",s:"",p:[5,50]},mig:{k:"proc",g:"MIG",l:"Migration job",s:"Flyway",p:[30,15]},db:{k:"db",l:"Database",s:"",p:[56,55]},v1:{k:"container",l:"App v1",s:"reads full_name",p:[86,20]},v2:{k:"container",l:"App v2",s:"reads display_name",p:[86,85]}},
 steps:[
  {t:"Expand",s:"Add, don't rename",d:"Release N adds display_name (nullable) and a trigger or dual-write to keep it filled. v1 is unaffected.",m:[["pipe","mig","RUN","flyway migrate V42__add_display_name","",[],0],["mig","db","DDL","ALTER TABLE users ADD COLUMN display_name text (no lock)","",[],2000]]},
  {t:"Backfill",s:"In batches",d:"Copy existing values in chunks so the table is never locked for long.",tip:"One giant UPDATE locks rows, bloats WAL and can stall replication. Batch it.",m:[["mig","db","SQL","UPDATE users SET display_name=full_name WHERE id BETWEEN … (×200)","",[],120000]]},
  {t:"Rolling deploy",s:"Both versions live",d:"v2 reads and writes display_name (and still writes full_name). v1 pods still running are fine.",m:[["pipe","v2","DEPLOY","Roll out v2","",[],60000],["v1","db","SQL","SELECT full_name …","",[],1],["v2","db","SQL","SELECT display_name …","",[],1]]},
  {t:"Contract later",s:"Release N+1",d:"Once no version reads full_name and rollback to v1 is no longer needed, a later migration drops it.",m:[["pipe","mig","RUN","V43__drop_full_name (next release)","",[],604800000],["mig","db","DDL","ALTER TABLE users DROP COLUMN full_name","",[],1000]]}
 ]}
]);
add("azure-devops",[
{id:"kvvg",title:"Key Vault–linked variable group",sub:"service connection → Key Vault → masked pipeline variables",
 overview:"A variable group linked to Key Vault fetches the current secret values at the start of each run through a service connection. Values are masked in logs and never stored in Azure DevOps.",
 props:[["Link","Library → variable group → Link secrets from Key Vault"],["Access","service connection needs Get + List"],["Rotation","next run picks up new value"],["Gotcha","secrets not mapped into scripts' env automatically"]],
 notes:["azure-devops/phase-05-build-pipeline.md","azure-devops/phase-12-security-compliance.md","azure-devops/phase-07-environment-architecture.md"],
 nodes:{run:{k:"pipeline",l:"Pipeline run",s:"",p:[5,50]},ado:{k:"proc",g:"ADO",l:"Azure DevOps",s:"variable group kv-prod",p:[30,20]},sc:{k:"vault",g:"SC",l:"Service connection",s:"workload identity",p:[56,75]},kv:{k:"vault",l:"Key Vault",s:"kv-prod",p:[80,25]},agent:{k:"server",l:"Agent",s:"",p:[95,80]}},
 steps:[
  {t:"Run starts",s:"Resolve the group",d:"The YAML references the group. The first use needs a one-time pipeline permission approval.",m:[["run","ado","YAML","variables: - group: kv-prod","",[],0]]},
  {t:"Fetch secrets",s:"Through the connection",d:"Azure DevOps authenticates as the service connection and reads only the secrets selected in the group.",m:[["ado","sc","AUTH","Federated token","",[],300],["sc","kv","HTTPS","GET secrets/sql-password, api-key","",[],200],["kv","ado","HTTPS","Current versions","",[],100]]},
  {t:"Masked on the agent",s:"*** in logs",d:"Values are sent to the agent as secret variables and masked in logs. Scripts must map them explicitly.",tip:"$(sql-password) works in tasks, but a bash step only sees it if you add env: SQL_PASSWORD: $(sql-password).",f:[["YAML","- bash: ./deploy.sh\n  env:\n    SQL_PASSWORD: $(sql-password)"]],m:[["ado","agent","JOB","secret vars (masked)","",[],500],["agent","agent","LOG","Connecting with password ***","",[],1]]}
 ]}
]);
add("automation",[
{id:"rotate",title:"Automatic secret rotation",sub:"near-expiry event → function → new secret → apps reload",
 overview:"Key Vault raises an event 30 days before a secret expires. A function generates a new credential at the source (database), stores it as a new version, and apps that reference the latest version pick it up on their next refresh.",
 props:[["Trigger","Event Grid SecretNearExpiry"],["Two credentials","alternate between users/keys for zero downtime"],["Apps","reference without a version, refresh cache"],["Audit","Key Vault logs to Log Analytics"]],
 notes:["devops_automation_notes/part3_azure_automation.md","azure/az305_exam_handbook.md"],
 nodes:{kv:{k:"vault",l:"Key Vault",s:"sql-password",p:[10,50]},eg:{k:"cloud",g:"EG",l:"Event Grid",s:"",p:[32,20]},fn:{k:"func",l:"Rotation function",s:"",p:[56,55]},db:{k:"db",l:"Azure SQL",s:"",p:[80,20]},app:{k:"server",l:"App Service",s:"KV reference",p:[92,80]}},
 steps:[
  {t:"Near expiry",s:"Event fires",d:"30 days before expiry Key Vault publishes SecretNearExpiry.",m:[["kv","eg","EVENT","Microsoft.KeyVault.SecretNearExpiry sql-password","",[],0],["eg","fn","EVENT","Invoke rotation","",[],200]]},
  {t:"Rotate at the source",s:"Alternate credential",d:"The function resets the password for the currently inactive login (app_b), so app_a keeps working throughout.",m:[["fn","db","SQL","ALTER LOGIN app_b WITH PASSWORD='…'","",[],500]]},
  {t:"Store new version",s:"With expiry",d:"The new value becomes the current version, tagged with which login it belongs to.",m:[["fn","kv","HTTPS","SetSecret sql-password (login=app_b, exp +90d)","",[],200]]},
  {t:"Apps pick it up",s:"Reference refresh",d:"App Service resolves Key Vault references periodically (within 24 h) or on restart; the old login keeps working until the next rotation.",tip:"Rotating a single credential in place causes an outage window between 'changed' and 'everyone reloaded'. Use two.",m:[["app","kv","HTTPS","Resolve @Microsoft.KeyVault(SecretUri=…/sql-password/)","",[],3600000],["app","db","SQL","Connect as app_b","",[],10]]}
 ]}
]);
add("cybersecurity",[
{id:"ir",title:"Incident response lifecycle",sub:"detect → triage → contain → eradicate → recover → learn",
 overview:"A phishing email leads to a compromised laptop. Follow the NIST incident response phases with what each actually looks like: an EDR alert, scoping, isolating the host, revoking sessions, rebuilding, and the post-incident review.",
 props:[["Framework","NIST SP 800-61"],["Evidence first","memory + disk before wiping"],["Comms","incident channel, timeline"],["Output","lessons learned + control changes"]],
 notes:["cybersecurity-notes/batch-01-fundamentals.md","cybersecurity-notes/case-study-01-siem-pipeline.md"],
 nodes:{edr:{k:"proc",g:"EDR",l:"EDR",s:"",p:[5,55]},siem:{k:"server",l:"SIEM",s:"",p:[26,20]},soc:{k:"user",l:"SOC analyst",s:"",p:[48,60]},host:{k:"laptop",l:"Victim laptop",s:"",p:[72,20]},idp:{k:"vault",g:"IDP",l:"Identity provider",s:"",p:[94,60]}},
 steps:[
  {t:"Detect",s:"Alert",d:"EDR flags Word spawning PowerShell with an encoded command. The SIEM correlates it with a phishing email to the same user.",m:[["edr","siem","ALERT","winword.exe → powershell -enc … (T1059.001)","",[],0],["siem","soc","INCIDENT","High: same user received phishing 4 min earlier","",[],60000]]},
  {t:"Triage and scope",s:"How big?",d:"The analyst confirms malicious, checks for the same IOC elsewhere and opens an incident record and timeline.",m:[["soc","siem","QUERY","Same hash / C2 domain across fleet → 1 host","",[],600000]]},
  {t:"Contain",s:"Stop the spread",d:"Isolate the host from the network (EDR keeps its own channel), revoke the user's sessions and reset credentials.",tip:"Collect volatile evidence (memory) before rebooting or wiping. Reimaging first destroys the story.",m:[["soc","host","ISOLATE","Network isolation via EDR","",[],1000],["soc","idp","REVOKE","Revoke refresh tokens; force password reset + MFA re-register","",[],60000],["soc","host","COLLECT","Memory image + triage package","",[],900000]]},
  {t:"Eradicate and recover",s:"Clean rebuild",d:"Block IOCs, reimage the laptop, restore user data from backup, monitor closely for reinfection.",m:[["soc","edr","BLOCK","Add hash + domain to blocklists","",[],1000],["soc","host","REIMAGE","Rebuild from golden image","",[],7200000]]},
  {t:"Lessons learned",s:"Fix the cause",d:"The review finds macros from internet files were allowed. A policy change blocks them; detections are tuned.",m:[["soc","siem","REVIEW","Post-incident report; GPO: block macros from internet","",[],259200000]]}
 ]},
{id:"pki",title:"Certificate issuance and validation",sub:"CSR → CA signs → chain built → revocation checked",
 overview:"An internal service gets a certificate from the company CA. Watch what is in a CSR, how the CA signs it, and how a client validates the chain up to a trusted root and checks revocation.",
 props:[["Chain","leaf → intermediate → root (in trust store)"],["Names","subjectAltName, not CN"],["Revocation","OCSP / CRL"],["Root key","offline"]],
 notes:["cybersecurity-notes/batch-01-fundamentals.md","cybersecurity-notes/batch-03-cryptography.md"],
 nodes:{srv:{k:"server",l:"api.internal",s:"",p:[5,50]},ica:{k:"vault",g:"ICA",l:"Issuing CA",s:"intermediate",p:[34,20]},root:{k:"vault",g:"ROOT",l:"Root CA",s:"offline",p:[60,20]},cli:{k:"laptop",l:"Client",s:"trust store",p:[60,85]},ocsp:{k:"server",l:"OCSP responder",s:"",p:[94,50]}},
 steps:[
  {t:"Generate key and CSR",s:"Private key stays",d:"The server generates a key pair and a CSR containing its public key and requested names, signed with its private key.",m:[["srv","ica","CSR","CN=api.internal, SAN=DNS:api.internal (public key)","1 KB",[],0]]},
  {t:"CA signs",s:"Certificate issued",d:"The issuing CA checks the request is allowed, then signs a certificate. The intermediate's own certificate was signed by the offline root long ago.",m:[["ica","srv","CERT","Leaf cert (valid 1 y, EKU serverAuth) + intermediate","3 KB",[],2000],["root","ica","SIGNED","(earlier) intermediate cert signed by root","",[],1]]},
  {t:"Client validates",s:"Build the chain",d:"In the TLS handshake the server sends leaf + intermediate. The client verifies signatures up to a root in its trust store, checks dates, name and key usage.",tip:"Server sends only the leaf? Some clients fetch the intermediate, others fail. Always serve the full chain (minus root).",m:[["srv","cli","TLS","Certificate: leaf, intermediate","",[],100],["cli","cli","VERIFY","leaf ← intermediate ← root (trusted); SAN matches","",[],2]]},
  {t:"Revocation",s:"Still valid?",d:"The client asks the OCSP responder (or uses a stapled response) whether the serial is revoked.",m:[["cli","ocsp","OCSP","Status serial 4A:91…?","",[],5],["ocsp","cli","OCSP","good","",[],30]]}
 ]}
]);
add("web-vapt",[
{id:"csrf",title:"CSRF: a forged request rides your cookie",sub:"attack page → auto-submit → cookie sent → defenses",
 overview:"You are logged into your bank. A malicious page auto-submits a form to the bank; the browser attaches your session cookie, so the bank sees a valid request. Then see SameSite cookies and anti-CSRF tokens stop it.",
 props:[["Needs","cookie auth + state-changing request + predictable params"],["Defence 1","SameSite=Lax/Strict cookies"],["Defence 2","synchronizer token / double-submit"],["Not a fix","CORS (doesn't stop form posts)"]],
 notes:["web-vapt-notes/batch-04-xss-client.md","web-vapt-notes/batch-05-auth-authz.md"],
 nodes:{vic:{k:"laptop",l:"Victim browser",s:"logged in",p:[8,55]},evil:{k:"server",l:"evil.example",s:"attacker page",p:[40,15]},bank:{k:"server",l:"bank.example",s:"",p:[80,55]}},
 steps:[
  {t:"Visit the attacker page",s:"Hidden form",d:"The page contains a hidden form to bank.example/transfer and script that submits it on load.",m:[["vic","evil","HTTPS","GET /cute-cats","",[],0],["evil","vic","HTML","<form action=https://bank.example/transfer method=POST> to=attacker amount=5000 … submit()","",[],50]]},
  {t:"The forged request",s:"Cookie attached",d:"Without SameSite protection the browser includes the session cookie on this cross-site POST. The bank sees a normal authenticated request.",m:[["vic","bank","HTTPS","POST /transfer to=attacker&amount=5000 Cookie: session=…","",[],10],["bank","vic","HTTPS","200 Transfer complete","",[],80]]},
  {t:"Defence: SameSite",s:"Cookie withheld",d:"With SameSite=Lax (default in modern browsers) cookies aren't sent on cross-site POSTs, so the request is unauthenticated.",m:[["vic","bank","HTTPS","POST /transfer (no cookie)","",[],60000],["bank","vic","HTTPS","401 Unauthorized","",[],20]]},
  {t:"Defence: token",s:"Attacker can't know it",d:"The real form carries a random token tied to the session. The attacker's page can't read it (same-origin policy), so the forged request fails validation.",tip:"GET endpoints that change state bypass SameSite=Lax (top-level navigation). Never change state on GET.",m:[["vic","bank","HTTPS","POST /transfer … (csrf_token missing)","",[],60000],["bank","vic","HTTPS","403 CSRF token invalid","",[],10]]}
 ]},
{id:"ssrf",title:"SSRF to cloud metadata",sub:"URL fetcher → 169.254.169.254 → credentials stolen → IMDSv2 blocks",
 overview:"A 'fetch image from URL' feature lets the attacker make the server request internal addresses. The prize is the cloud metadata service, which hands out the instance role's credentials.",
 props:[["Target","169.254.169.254, internal admin APIs"],["Impact","cloud credentials, internal access"],["Fix","allowlist, block private ranges after DNS resolution"],["AWS","IMDSv2 (token, hop limit 1)"]],
 notes:["web-vapt-notes/batch-06-misconfigs.md","web-vapt-notes/batch-03-injection.md","cybersecurity-notes/batch-04-endpoint-cloud.md"],
 nodes:{att:{k:"user",l:"Attacker",s:"",p:[5,50]},app:{k:"server",l:"Web app",s:"/fetch?url=",p:[36,30]},imds:{k:"vault",g:"IMDS",l:"Metadata service",s:"169.254.169.254",p:[66,80]},s3:{k:"bucket",l:"S3",s:"customer data",p:[94,30]}},
 steps:[
  {t:"Normal use",s:"Fetch a URL",d:"The feature downloads an image from a user-supplied URL.",m:[["att","app","HTTPS","GET /fetch?url=https://imgs.example/cat.png","",[],0]]},
  {t:"Point it inside",s:"Metadata",d:"The attacker supplies the metadata address. The server, not the attacker, makes the request, from inside the network.",m:[["att","app","HTTPS","/fetch?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/web-role","",[],30000],["app","imds","HTTP","GET …/security-credentials/web-role (IMDSv1)","",[],2],["imds","app","HTTP","{AccessKeyId, SecretAccessKey, Token}","",[],2],["app","att","HTTPS","Response body echoed back","",[],5]]},
  {t:"Use the credentials",s:"From anywhere",d:"The attacker uses the role's temporary credentials from their own machine.",m:[["att","s3","API","aws s3 ls s3://acme-customers (stolen creds)","",[],60000]]},
  {t:"Defences",s:"IMDSv2 + validation",d:"IMDSv2 requires a PUT to get a session token first, with hop limit 1, which a simple URL fetch can't do. The app also resolves the hostname and rejects private and link-local addresses.",tip:"Validate after DNS resolution and re-check on redirects; 'attacker.com' can resolve to 169.254.169.254.",m:[["att","app","HTTPS","/fetch?url=http://169.254.169.254/…","",[],60000],["app","app","BLOCK","Resolved to link-local → 400","",[],1],["app","imds","HTTP","(if reached) GET without token","",[],1],["imds","app","HTTP","401 (IMDSv2 required)","",[],1]]}
 ]}
]);
add("ai-ml",[
{id:"tools",title:"LLM function calling",sub:"tools schema → tool call → your code runs → result → answer",
 overview:"The model never runs code. You describe tools; when it wants one, it returns a structured call; your application executes it, sends the result back, and the model writes the final answer.",
 props:[["Model output","tool name + JSON arguments"],["Executor","your code (validate everything)"],["Loop","until model returns text"],["Risk","prompt injection via tool results"]],
 notes:["ai-ml-notes/batch-05-llms.md","ai-ml-notes/batch-11-ai-agents.md"],
 nodes:{user:{k:"user",l:"User",s:"",p:[5,50]},app:{k:"server",l:"Your app",s:"",p:[34,50]},llm:{k:"cloud",g:"LLM",l:"Model API",s:"",p:[66,15]},api:{k:"server",l:"Weather API",s:"",p:[90,80]}},
 steps:[
  {t:"Request with tools",s:"Schemas",d:"The app sends the question plus JSON schemas for available tools.",m:[["user","app","CHAT","Do I need an umbrella in Pune tomorrow?","",[],0],["app","llm","HTTPS","messages + tools:[get_forecast(city, date)]","",[],10]]},
  {t:"Model asks for a tool",s:"Structured call",d:"The model responds with a tool call instead of text.",m:[["llm","app","HTTPS","tool_use get_forecast {city:'Pune', date:'2026-11-17'}","",[],600]]},
  {t:"Your code executes",s:"Validate, then run",d:"The app checks the arguments against an allowlist and calls the real API.",tip:"Treat arguments as untrusted input: a model can be talked into calling delete_user with someone else's ID.",m:[["app","api","HTTPS","GET /forecast?city=Pune&date=2026-11-17","",[],150],["api","app","HTTPS","{rain_prob: 0.7}","",[],5]]},
  {t:"Result back, final answer",s:"Loop ends",d:"The tool result goes back as a message; the model answers in text.",m:[["app","llm","HTTPS","tool_result {rain_prob: 0.7}","",[],10],["llm","app","HTTPS","Yes, 70% chance of rain — take one.","",[],500],["app","user","CHAT","Answer","",[],5]]}
 ]}
]);
add("webdev",[
{id:"oauth",title:"Login with OAuth 2.0 + PKCE",sub:"redirect → consent → code → token exchange → session",
 overview:"'Sign in with Google' for a web app. The browser is redirected to the identity provider, comes back with a short-lived code, and the backend exchanges it (with a PKCE verifier) for tokens. The user's password never touches your app.",
 props:[["Flow","authorization code + PKCE"],["state","CSRF protection"],["ID token","JWT: who the user is"],["Session","your own HttpOnly cookie"]],
 notes:["webdev-notes/batch-14-security.md","web-vapt-notes/batch-05-auth-authz.md"],
 nodes:{br:{k:"laptop",l:"Browser",s:"",p:[5,50]},app:{k:"server",l:"Your backend",s:"app.example",p:[40,20]},idp:{k:"vault",g:"IDP",l:"Identity provider",s:"accounts.idp",p:[80,50]},db:{k:"db",l:"Sessions",s:"",p:[40,90]}},
 steps:[
  {t:"Start login",s:"Redirect with state + challenge",d:"The backend creates random state and a PKCE verifier, stores them, and redirects the browser to the provider with the hashed challenge.",m:[["br","app","HTTPS","GET /login","",[],0],["app","br","HTTPS","302 → idp/authorize?client_id&redirect_uri&scope=openid email&state=x7f&code_challenge=…","",[],10]]},
  {t:"Authenticate and consent",s:"At the provider",d:"The user signs in at the provider (password, MFA) and approves the requested scopes.",m:[["br","idp","HTTPS","GET /authorize …","",[],50],["idp","br","HTTPS","Login + MFA + consent","",[],20000]]},
  {t:"Code returned",s:"Short-lived",d:"The provider redirects back with a one-time code and the same state. The backend checks state matches.",tip:"Exact-match redirect URIs. A wildcard redirect lets an attacker steal codes.",m:[["idp","br","HTTPS","302 → app.example/callback?code=Splx…&state=x7f","",[],10],["br","app","HTTPS","GET /callback?code=…&state=x7f","",[],20]]},
  {t:"Exchange code for tokens",s:"Back channel",d:"The backend posts the code and the PKCE verifier to the token endpoint. It gets an ID token (JWT) and access token, and verifies the JWT signature, issuer, audience and expiry.",m:[["app","idp","HTTPS","POST /token code, code_verifier, client auth","",[],100],["idp","app","HTTPS","{id_token: eyJ…, access_token, expires_in 3600}","",[],50]]},
  {t:"Your session",s:"HttpOnly cookie",d:"The backend creates its own session for the user and sets a secure cookie. Tokens stay on the server.",m:[["app","db","WRITE","session for sub=1093… email=asha@…","",[],5],["app","br","HTTPS","302 / Set-Cookie: sid=…; HttpOnly; Secure; SameSite=Lax","",[],5]]}
 ]}
]);
add("web3",[
{id:"dao",title:"DAO proposal through a timelock",sub:"propose → vote → queue → wait → execute",
 overview:"A governance change (raise a protocol fee) goes on-chain: token holders vote, the passed proposal is queued in a timelock, and after the delay anyone can execute it. The delay gives users time to exit if they disagree.",
 props:[["Contracts","Governor + Timelock (OpenZeppelin)"],["Voting","snapshot of delegated votes at proposal block"],["Thresholds","proposal threshold, quorum"],["Delay","e.g. 48 h timelock"]],
 notes:["web3-blockchain-notes/batch-12-dao-governance.md"],
 nodes:{prop:{k:"user",l:"Proposer",s:"",p:[5,30]},voters:{k:"user",l:"Token holders",s:"",p:[5,85]},gov:{k:"proc",g:"GOV",l:"Governor",s:"",p:[40,55]},tl:{k:"vault",g:"TL",l:"Timelock",s:"48 h",p:[68,20]},proto:{k:"proc",g:"SC",l:"Protocol contract",s:"owner = Timelock",p:[94,60]}},
 steps:[
  {t:"Propose",s:"Encoded call",d:"The proposer (above the threshold) submits target, value and calldata: setFee(30).",m:[["prop","gov","TX","propose([Protocol], [0], [setFee(30)], 'Raise fee')","",[],0]]},
  {t:"Vote",s:"Snapshot weights",d:"After the voting delay, holders vote with their delegated weight as of the proposal snapshot block, so tokens bought later don't count.",tip:"Flash-loan governance attacks exploit voting power measured at the current block. Snapshots prevent it.",m:[["voters","gov","TX","castVote(id, For) ×1,240","",[],86400000],["gov","gov","STATE","Succeeded: quorum 4% met, For 71%","",[],1]]},
  {t:"Queue",s:"Into the timelock",d:"The passed proposal is scheduled in the timelock with an ETA.",m:[["prop","gov","TX","queue(id)","",[],60000],["gov","tl","CALL","schedule(setFee(30), eta = now + 48 h)","",[],1]]},
  {t:"Execute",s:"After the delay",d:"Once the delay passes, anyone calls execute. The timelock, as the protocol's owner, makes the call.",m:[["prop","gov","TX","execute(id)","",[],172800000],["gov","tl","CALL","execute","",[],1],["tl","proto","CALL","setFee(30)","",[],1]]}
 ]}
]);
add("interview",[
{id:"login",title:"'Users can't log in': a troubleshooting walk",sub:"scope → layer by layer → root cause",
 overview:"The classic interview scenario. Instead of guessing, narrow it: who is affected, which layer fails. Here the cause is clock skew breaking Kerberos and token validation after a time-sync change.",
 props:[["First questions","everyone or some? since when? what changed?"],["Method","bottom up: network → DNS → auth → app"],["Root cause","NTP misconfig → 7 min skew"],["Kerberos","max skew 5 min"]],
 notes:["first_review/review_handbook.md","edge_cases/linux_edge_cases.md"],
 nodes:{you:{k:"user",l:"You",s:"on call",p:[5,50]},user:{k:"laptop",l:"Affected user",s:"",p:[28,15]},dns:{k:"dns",l:"DNS",s:"",p:[50,85]},app:{k:"server",l:"App server",s:"",p:[72,20]},dc:{k:"dc",l:"Domain controller",s:"",p:[94,65]}},
 steps:[
  {t:"Scope",s:"Who and since when",d:"Everyone hitting app server 2 since 09:10; server 1 is fine. That points at server 2, and at whatever changed around 09:10.",m:[["you","user","ASK","Error text? Which URL? Since when?","",[],0],["user","you","REPLY","'Authentication failed' since ~09:10 on app2","",[],60000]]},
  {t:"Network and DNS",s:"Rule them out",d:"The server resolves and reaches the DC fine.",m:[["you","dns","CMD","nslookup dc01.ad.lab.test → 10.0.0.10","",[],1000],["you","dc","CMD","Test-NetConnection dc01 -Port 88 → True","",[],1000]]},
  {t:"Read the actual error",s:"Logs",d:"The app log says the token is 'not yet valid' and the system log shows KRB_AP_ERR_SKEW.",m:[["you","app","CMD","journalctl / Event Viewer → KRB_AP_ERR_SKEW; JWT nbf in future","",[],5000]]},
  {t:"Root cause",s:"Clock skew",d:"app2's clock is 7 minutes off; a config change at 09:05 pointed it at an unreachable NTP server. Kerberos allows only 5 minutes.",tip:"In the interview say the method out loud: scope, what changed, layer by layer, read the error, then fix and prevent.",m:[["you","app","CMD","timedatectl / w32tm /query /status → offset +7m12s, source unreachable","",[],1000],["you","app","FIX","Point NTP back at DC; force resync","",[],60000],["user","app","LOGIN","Success","",[],1000]]}
 ]}
]);
})();
