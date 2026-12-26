/* Hand-written topic metadata, quizzes and mini projects.
   Projects: steps are [text, optional command block]. lvl: b beginner, m intermediate, a advanced. */
window.TRACKS = [
{id:"linux",group:"Foundations",title:"Linux administration",blurb:"Filesystems, permissions, processes, systemd, storage, performance and the CLI power tools.",
 include:["linux/","linux_qa.md"],practice:["tasks/linux/level_1.md","tasks/linux/level_2.md","tasks/linux/level_3.md","labs/linux_etc_disaster_recovery.md","edge_cases/linux_edge_cases.md"],
 quiz:[
  {q:"df says the disk is 100% full, but du on every directory adds up to far less. Most likely cause?",o:["Filesystem corruption","A deleted file is still held open by a running process","Too many small files","Swap is full"],a:1,w:"The space is freed only when the last file descriptor closes. Find it with lsof +L1 and restart the process or truncate via /proc/PID/fd/N."},
  {q:"Writes fail with 'No space left on device' but df -h shows 40% free. What do you check next?",o:["df -i for inode exhaustion","free -m","dmesg for OOM","ulimit -n"],a:0,w:"Millions of tiny files can use every inode while blocks remain free."},
  {q:"Permissions 750 on a directory mean:",o:["Owner rwx, group r-x, others none","Owner rw-, group r-x, others rwx","Everyone can list it","Setgid is set"],a:0,w:"7 = rwx, 5 = r-x, 0 = ---. Directories need x to be entered."},
  {q:"What is the difference between systemctl enable and systemctl start?",o:["None","enable starts it at boot (creates symlinks); start runs it now","enable runs it now; start at boot","enable is for timers only"],a:1,w:"Use enable --now to do both."},
  {q:"Load average is 8 on a 4-core box, but CPU usage is 10%. What is happening?",o:["Nothing, load is fine","Processes waiting on I/O (D state) count towards load","The kernel is idle","Too many cron jobs"],a:1,w:"Linux load includes uninterruptible sleep. Check iostat, vmstat (wa) and ps for D-state processes."}],
 projects:[
  {t:"Stage a disk-full incident, then fix it",lvl:"b",time:"30 min",goal:"Reproduce the two classic disk-full mysteries (deleted-but-open files, inode exhaustion) on a throwaway loop filesystem.",steps:[
   ["Create and mount a 200 MB scratch filesystem.","fallocate -l 200M /tmp/disk.img\nmkfs.ext4 -q /tmp/disk.img\nsudo mkdir -p /mnt/lab && sudo mount -o loop /tmp/disk.img /mnt/lab"],
   ["Fill it with a file that a process keeps open, then delete the file.","sudo sh -c 'exec 3>/mnt/lab/big.log; dd if=/dev/zero bs=1M count=170 >&3; sleep 900' &\nsleep 3; sudo rm /mnt/lab/big.log\ndf -h /mnt/lab; sudo du -sh /mnt/lab"],
   ["Find the culprit and free the space without a reboot.","sudo lsof +L1 | grep /mnt/lab\nsudo truncate -s 0 /proc/<PID>/fd/3     # or kill the process\ndf -h /mnt/lab"],
   ["Now exhaust inodes instead of blocks and read the error.","df -i /mnt/lab\nsudo bash -c 'for i in $(seq 1 60000); do touch /mnt/lab/f$i || break; done'\ndf -h /mnt/lab; df -i /mnt/lab"],
   ["Clean up.","sudo umount /mnt/lab && rm /tmp/disk.img"]]},
  {t:"Write a hardened systemd service with a timer",lvl:"m",time:"45 min",goal:"Replace a cron job with a systemd service + timer, sandbox it, and read its logs with journalctl.",steps:[
   ["Create the script.","sudo tee /usr/local/bin/disk-report.sh >/dev/null <<'SH'\n#!/usr/bin/env bash\nset -euo pipefail\ndf -h --output=target,pcent | awk 'NR>1 && $2+0 > 80 {print \"WARN\", $0}'\necho \"disk report done\"\nSH\nsudo chmod 755 /usr/local/bin/disk-report.sh"],
   ["Create the service with sandboxing options.","sudo tee /etc/systemd/system/disk-report.service >/dev/null <<'U'\n[Unit]\nDescription=Disk usage report\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/disk-report.sh\nDynamicUser=yes\nProtectSystem=strict\nProtectHome=yes\nPrivateTmp=yes\nNoNewPrivileges=yes\nU"],
   ["Add a timer that runs every 5 minutes and enable it.","sudo tee /etc/systemd/system/disk-report.timer >/dev/null <<'U'\n[Unit]\nDescription=Run disk report every 5 minutes\n[Timer]\nOnCalendar=*:0/5\nPersistent=true\n[Install]\nWantedBy=timers.target\nU\nsudo systemctl daemon-reload\nsudo systemctl enable --now disk-report.timer\nsystemctl list-timers disk-report.timer"],
   ["Run it once by hand and read the logs; then check the sandbox score.","sudo systemctl start disk-report.service\njournalctl -u disk-report.service -n 20 --no-pager\nsystemd-analyze security disk-report.service"]]},
  {t:"A shared team directory with setgid and ACLs",lvl:"b",time:"30 min",goal:"Give a group a folder where every new file is automatically group-writable, the way real shared project directories are set up.",steps:[
   ["Create a group and two users.","sudo groupadd devs\nsudo useradd -m -G devs asha\nsudo useradd -m -G devs ravi"],
   ["Create the directory with setgid so new files inherit the group.","sudo mkdir /srv/project\nsudo chown root:devs /srv/project\nsudo chmod 2770 /srv/project\nls -ld /srv/project      # drwxrws---"],
   ["Add a default ACL so new files are group-writable regardless of each user's umask.","sudo setfacl -d -m g:devs:rwx /srv/project\ngetfacl /srv/project"],
   ["Test as both users.","sudo -u asha touch /srv/project/plan.md\nsudo -u ravi sh -c 'echo edit >> /srv/project/plan.md'\nls -l /srv/project"],
   ["Clean up.","sudo rm -rf /srv/project; sudo userdel -r asha; sudo userdel -r ravi; sudo groupdel devs"]]}
 ]},
{id:"windows",group:"Foundations",title:"Windows Server",blurb:"Active Directory, DNS, DHCP, Group Policy, file services, IIS and PowerShell administration.",
 include:["windows/"],practice:["tasks/windows_server/level_1.md","tasks/windows_server/level_2.md","tasks/windows_server/level_3.md","labs/iis_practice_lab.md"],
 quiz:[
  {q:"Which FSMO role is the authority for password changes and the domain's time source?",o:["Schema Master","RID Master","PDC Emulator","Infrastructure Master"],a:2,w:"The PDC Emulator gets urgent password replication and is the root of the domain time hierarchy."},
  {q:"In what order is Group Policy applied?",o:["OU, Domain, Site, Local","Local, Site, Domain, OU","Domain, OU, Local, Site","Site, Local, OU, Domain"],a:1,w:"LSDOU. Later policies win on conflict, unless Enforced or Block Inheritance changes that."},
  {q:"A user has Full Control in share permissions but Read in NTFS. Over the network they get:",o:["Full Control","Read","Modify","No access"],a:1,w:"The most restrictive of the effective share and NTFS permissions applies to network access."},
  {q:"Which command shows which GPOs actually applied to a user and computer?",o:["gpupdate /force","gpresult /r","dcdiag","repadmin /showrepl"],a:1,w:"gpresult /r (or /h report.html for a full report). gpupdate only refreshes policy."},
  {q:"DHCP option 006 sets:",o:["Default gateway","DNS servers","Domain name","NTP server"],a:1,w:"003 is router (gateway), 006 DNS servers, 015 DNS domain name."}],
 projects:[
  {t:"Build a one-DC lab domain with PowerShell",lvl:"m",time:"60 min",goal:"Promote a Windows Server VM to a domain controller and create an OU structure and users from a CSV, all from PowerShell.",steps:[
   ["Create a Windows Server 2022 VM (Hyper-V or VirtualBox, free 180-day evaluation ISO). Give it a static IP and rename it.","Rename-Computer -NewName DC01 -Restart\nNew-NetIPAddress -InterfaceAlias Ethernet -IPAddress 192.168.50.10 -PrefixLength 24 -DefaultGateway 192.168.50.1"],
   ["Install AD DS and create the forest. Use a subdomain of a domain you own, or a test name, never .local.","Install-WindowsFeature AD-Domain-Services -IncludeManagementTools\nInstall-ADDSForest -DomainName ad.lab.test -DomainNetbiosName LAB -InstallDns"],
   ["After the reboot, create OUs and users from a CSV.","New-ADOrganizationalUnit -Name Staff -Path 'DC=ad,DC=lab,DC=test'\n# users.csv: Name,Sam,Dept\nImport-Csv users.csv | ForEach-Object {\n  New-ADUser -Name $_.Name -SamAccountName $_.Sam -Department $_.Dept `\n    -Path 'OU=Staff,DC=ad,DC=lab,DC=test' -Enabled $true `\n    -AccountPassword (Read-Host -AsSecureString \"Password for $($_.Sam)\")\n}"],
   ["Verify health.","dcdiag /q\nGet-ADUser -Filter * -SearchBase 'OU=Staff,DC=ad,DC=lab,DC=test' | Select Name,Enabled\nResolve-DnsName _ldap._tcp.dc._msdcs.ad.lab.test -Type SRV"]]},
  {t:"Group Policy: password policy, drive map and a troubleshooting report",lvl:"b",time:"40 min",goal:"Create and link GPOs, join a client, and prove what applied with gpresult.",steps:[
   ["Create and link a GPO to the Staff OU.","New-GPO -Name 'Staff Desktop' | New-GPLink -Target 'OU=Staff,DC=ad,DC=lab,DC=test'"],
   ["In Group Policy Management, add a mapped drive (User Configuration > Preferences > Drive Maps) and a desktop wallpaper or login message."],
   ["Join a second VM to the domain, log in as a Staff user, and refresh policy.","Add-Computer -DomainName ad.lab.test -Restart\ngpupdate /force"],
   ["Produce a report and find your GPO in it. Then block inheritance on the OU and see what changes.","gpresult /h C:\\gp.html\nstart C:\\gp.html"]]},
  {t:"Host a site on IIS with PowerShell",lvl:"b",time:"30 min",goal:"Install IIS, create an app pool and site with a host-header binding, and read the logs.",steps:[
   ["Install IIS and the management module.","Install-WindowsFeature Web-Server -IncludeManagementTools\nImport-Module WebAdministration"],
   ["Create content, an app pool and the site.","New-Item C:\\sites\\demo -ItemType Directory\nSet-Content C:\\sites\\demo\\index.html '<h1>Hello from IIS</h1>'\nNew-WebAppPool demo-pool\nNew-Website -Name demo -PhysicalPath C:\\sites\\demo -HostHeader demo.ad.lab.test -Port 80 -ApplicationPool demo-pool"],
   ["Add a DNS A record (or hosts entry) and test.","Add-DnsServerResourceRecordA -ZoneName ad.lab.test -Name demo -IPv4Address 192.168.50.10\nInvoke-WebRequest http://demo.ad.lab.test -UseBasicParsing"],
   ["Read the W3C log and identify the status code and time-taken fields.","Get-ChildItem C:\\inetpub\\logs\\LogFiles\\W3SVC* | Sort LastWriteTime | Select -Last 1 | Get-Content -Tail 5"]]}
 ]},
{id:"networking",group:"Foundations",title:"Networking & DNS",blurb:"OSI/TCP-IP, subnetting, routing, TLS, firewalls, load balancers, VPNs, DNS.",
 include:["networking/","quick-reference/dns_notes.md"],practice:["tasks/networking/level_1.md","tasks/networking/level_2.md","tasks/networking/level_3.md","labs/networking_practice_lab.md","edge_cases/networking_edge_cases.md"],
 extra:[["DNS Field Guide (interactive)","dns-field-guide.html"]],
 quiz:[
  {q:"How many usable host addresses does a /26 have?",o:["64","62","30","126"],a:1,w:"2^(32-26) = 64 addresses minus network and broadcast. In Azure subtract 5 reserved, AWS also 5."},
  {q:"Which address is NOT in an RFC 1918 private range?",o:["10.20.30.40","172.31.255.1","172.32.0.1","192.168.0.1"],a:2,w:"The 172 private range is 172.16.0.0/12, i.e. 172.16 to 172.31."},
  {q:"Ping to a server works but HTTPS times out. The problem is most likely at:",o:["Layer 1","Layer 2","Layer 4 or above (port blocked or service not listening)","DNS"],a:2,w:"ICMP reaching the host proves L3 routing. Check the port with nc/Test-NetConnection, firewalls/NSGs and ss -tlnp."},
  {q:"The TCP three-way handshake is:",o:["SYN, ACK, FIN","SYN, SYN-ACK, ACK","ACK, SYN, SYN-ACK","SYN, RST, ACK"],a:1,w:"A SYN followed by RST means the port is closed; no reply means filtered."},
  {q:"A stateful firewall (like a security group) means:",o:["Return traffic for allowed connections is automatically allowed","Every packet needs an explicit rule both ways","It only filters by MAC address","It logs state to disk"],a:0,w:"NACLs in AWS are stateless and need rules for both directions, including ephemeral ports."}],
 projects:[
  {t:"Subnet a cloud network by hand, then verify with code",lvl:"b",time:"30 min",goal:"Carve 10.40.0.0/16 into subnets for a 3-tier app across 2 zones and check your maths.",steps:[
   ["On paper: allocate /24s for web, app and data in two zones, a /26 for a gateway subnet and a /27 for a bastion. Leave room for growth."],
   ["Verify with Python's ipaddress module.","python3 - <<'PY'\nimport ipaddress as ip\nnet = ip.ip_network('10.40.0.0/16')\nsubs = list(net.subnets(new_prefix=24))[:6]\nfor s in subs: print(s, s.num_addresses - 5, 'usable in Azure/AWS')\nprint(list(ip.ip_network('10.40.250.0/24').subnets(new_prefix=26))[:2])\nPY"],
   ["Check for overlaps with an on-prem range you want to connect, e.g. 10.40.8.0/22.","python3 -c \"import ipaddress as ip; print(ip.ip_network('10.40.8.0/22').overlaps(ip.ip_network('10.40.0.0/16')))\""],
   ["Write the plan as a table (name, CIDR, usable IPs, purpose). Keep it; it is a real design artifact."]]},
  {t:"Watch a TCP handshake and a TLS negotiation",lvl:"m",time:"40 min",goal:"Capture real packets and map them to the theory: handshake, TLS hello, certificate, teardown.",steps:[
   ["Capture traffic to one site in a terminal.","sudo tcpdump -ni any -w /tmp/https.pcap 'host example.com and port 443'"],
   ["In another terminal, make one request, then stop the capture.","curl -sv https://example.com -o /dev/null 2>&1 | grep -E 'Connected|SSL|TLS|subject|issuer'"],
   ["Open the pcap in Wireshark. Find SYN, SYN-ACK, ACK, ClientHello (SNI field), ServerHello, and the FIN or RST at the end. Note the TLS version and cipher."],
   ["Inspect the certificate chain directly.","openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates"]]},
  {t:"Build a mini network with Linux namespaces",lvl:"a",time:"45 min",goal:"Create two isolated 'hosts', a bridge (switch), a gateway and NAT, all inside one Linux machine.",steps:[
   ["Create two namespaces and a bridge.","sudo ip netns add red; sudo ip netns add blue\nsudo ip link add br0 type bridge && sudo ip link set br0 up\nsudo ip addr add 10.200.0.1/24 dev br0"],
   ["Connect each namespace to the bridge with a veth pair.","for ns in red blue; do\n  sudo ip link add veth-$ns type veth peer name br-$ns\n  sudo ip link set veth-$ns netns $ns\n  sudo ip link set br-$ns master br0 && sudo ip link set br-$ns up\ndone\nsudo ip netns exec red  ip addr add 10.200.0.10/24 dev veth-red\nsudo ip netns exec blue ip addr add 10.200.0.20/24 dev veth-blue\nfor ns in red blue; do sudo ip netns exec $ns ip link set veth-$ns up; sudo ip netns exec $ns ip link set lo up; done"],
   ["Ping between hosts (layer 2 via the bridge).","sudo ip netns exec red ping -c2 10.200.0.20"],
   ["Add a default route and NAT so namespaces reach the internet.","for ns in red blue; do sudo ip netns exec $ns ip route add default via 10.200.0.1; done\nsudo sysctl -w net.ipv4.ip_forward=1\nsudo iptables -t nat -A POSTROUTING -s 10.200.0.0/24 ! -o br0 -j MASQUERADE\nsudo ip netns exec red ping -c2 1.1.1.1"],
   ["Clean up.","sudo ip netns del red; sudo ip netns del blue; sudo ip link del br0\nsudo iptables -t nat -D POSTROUTING -s 10.200.0.0/24 ! -o br0 -j MASQUERADE"]]}
 ]},
{id:"git",group:"Foundations",title:"Git & GitHub",blurb:"Git internals, branching, recovery, workflows, and the GitHub platform: PRs, protection, Actions, security.",
 include:["git/","github/"],practice:["tasks/git/level_1.md","tasks/git/level_2.md","tasks/git/level_3.md","edge_cases/git_edge_cases.md"],
 quiz:[
  {q:"Undo the last commit but keep its changes staged:",o:["git reset --hard HEAD~1","git reset --soft HEAD~1","git revert HEAD","git checkout HEAD~1"],a:1,w:"--soft moves the branch only; --mixed (default) also unstages; --hard discards changes."},
  {q:"You ran git reset --hard and lost commits. How do you find them?",o:["They are gone","git reflog","git log --all only","git fsck --full"],a:1,w:"The reflog records where HEAD has been. git reset --hard <sha from reflog> restores it."},
  {q:"Why prefer --force-with-lease over --force?",o:["It is faster","It refuses to overwrite the remote if someone else pushed since your last fetch","It signs commits","It skips hooks"],a:1,w:"It protects teammates' work on shared branches."},
  {q:"A secret was committed and pushed to a public repo. First action?",o:["Rewrite history with git filter-repo","Revoke and rotate the secret","Delete the repository","Make the repo private"],a:1,w:"Assume it is already harvested. Rotate first, then clean history and enable secret scanning/push protection."},
  {q:"What does git revert do differently from git reset?",o:["Nothing","Creates a new commit that undoes a previous one, safe for shared history","Deletes the commit","Only works on merges"],a:1,w:"Revert keeps history intact, so it is the right tool on shared branches like main."}],
 projects:[
  {t:"Break a repo and recover everything",lvl:"b",time:"30 min",goal:"Practise reflog, reset, cherry-pick and restore on a scratch repository until recovery is muscle memory.",steps:[
   ["Create a repo with a few commits.","mkdir gitlab && cd gitlab && git init -q -b main\nfor i in 1 2 3 4; do echo \"v$i\" > app.txt; git add app.txt; git commit -qm \"commit $i\"; done\ngit log --oneline"],
   ["Disaster 1: hard reset away two commits, then recover them.","git reset --hard HEAD~2\ngit reflog | head\ngit reset --hard HEAD@{1}"],
   ["Disaster 2: commit to the wrong branch, move it with cherry-pick.","git switch -c feature\ngit switch main   # use 'master' if that is your default\necho hotfix > fix.txt; git add fix.txt; git commit -qm 'fix on wrong branch'\ngit switch feature && git cherry-pick main\ngit switch main && git reset --hard HEAD~1"],
   ["Disaster 3: restore a single deleted file from an older commit.","git rm -q app.txt && git commit -qm 'oops'\ngit restore --source=HEAD~1 app.txt && git add app.txt && git commit -qm 'restore app.txt'"]]},
  {t:"Find the bad commit with git bisect",lvl:"m",time:"30 min",goal:"Automate a binary search through history to find which commit broke a test.",steps:[
   ["Make 30 commits where commit 17 introduces a bug.","mkdir bisect-lab && cd bisect-lab && git init -q\nfor i in $(seq 1 30); do\n  if [ $i -ge 17 ]; then echo 'exit 1' > test.sh; else echo 'exit 0' > test.sh; fi\n  echo $i > version; git add .; git commit -qm \"change $i\"\ndone"],
   ["Bisect with the test as the judge.","git bisect start HEAD HEAD~29\ngit bisect run sh test.sh\ngit bisect reset"],
   ["Note how many steps it took (about log2(30), so 5). Try it on a real project with your unit test command."]]},
  {t:"Protected main branch with PRs and a required check",lvl:"m",time:"45 min",goal:"Set up the GitHub workflow most teams use: no direct pushes to main, PRs with a passing CI check.",steps:[
   ["Create a repo with the GitHub CLI.","gh repo create pr-lab --private --clone && cd pr-lab\necho '# pr-lab' > README.md && git add . && git commit -m init && git push -u origin HEAD"],
   ["Add a CI workflow.","mkdir -p .github/workflows && cat > .github/workflows/ci.yml <<'Y'\nname: ci\non: [pull_request]\njobs:\n  lint:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: test -f README.md\nY\ngit add . && git commit -m 'add ci' && git push"],
   ["In Settings > Rules (rulesets) or Branches, protect the default branch: require a pull request and require the 'lint' status check."],
   ["Try pushing directly to main (rejected), then open a PR and watch the check gate the merge.","git switch -c docs && echo 'more' >> README.md && git commit -am docs && git push -u origin docs\ngh pr create --fill && gh pr checks --watch"]]}
 ]},
{id:"scripting",group:"Foundations",title:"Scripting & commands",blurb:"Bash and Python for automation, plus command references for Linux, Azure CLI, kubectl and Windows.",
 include:["scripting/","commands/"],practice:[],
 quiz:[
  {q:"What does set -euo pipefail do at the top of a Bash script?",o:["Enables debugging","Exit on errors, error on unset variables, and fail a pipeline if any command in it fails","Runs as root","Disables globbing"],a:1,w:"Without pipefail, 'false | true' succeeds and hides failures."},
  {q:"Why write \"$file\" instead of $file?",o:["Style only","Prevents word splitting and glob expansion on spaces or *","Makes it faster","Exports the variable"],a:1,w:"A filename with a space would otherwise become two arguments."},
  {q:"Safest way to run an external command from Python with user-supplied input?",o:["os.system(f'ls {x}')","subprocess.run(['ls', x], check=True)","subprocess.run(f'ls {x}', shell=True)","eval"],a:1,w:"A list of arguments with no shell avoids injection; check=True raises on failure."},
  {q:"An idempotent script is one that:",o:["Runs only once","Produces the same end state no matter how many times it runs","Has no side effects","Is written in Python"],a:1,w:"E.g. 'mkdir -p' and 'create if not exists' patterns. Essential for automation that may retry."},
  {q:"In Bash, $? holds:",o:["The PID of the shell","The exit status of the last command","The number of arguments","The last argument"],a:1,w:"0 means success. $# is the argument count, $$ the PID, $! the last background PID."}],
 projects:[
  {t:"Access-log analyser: one-liner first, Python second",lvl:"b",time:"40 min",goal:"Answer real ops questions from an nginx access log with awk/sort/uniq, then rebuild it as a reusable Python tool.",steps:[
   ["Generate a sample log (or use a real one).","python3 - <<'PY' > access.log\nimport random\nips=[f'203.0.113.{i}' for i in range(1,30)]\npaths=['/','/api/login','/api/orders','/health','/static/app.js']\ncodes=[200]*20+[404,500,502,401]\nfor _ in range(5000):\n  print(f'{random.choice(ips)} - - [15/Nov/2026:10:{random.randint(10,59)}:00 +0530] \"GET {random.choice(paths)} HTTP/1.1\" {random.choice(codes)} {random.randint(200,9000)} \"-\" \"curl/8.5\"')\nPY"],
   ["Top 5 client IPs, status code counts, and 5xx by path.","awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5\nawk '{print $9}' access.log | sort | uniq -c | sort -rn\nawk '$9 ~ /^5/ {print $7}' access.log | sort | uniq -c | sort -rn"],
   ["Rewrite in Python with argparse: options --top N and --status 5xx, output as a table or JSON (--json).","python3 logstats.py access.log --top 5 --status 5xx --json"],
   ["Add one pytest test that feeds three log lines and checks the counts."]]},
  {t:"Health-check script with proper exit codes and alerting",lvl:"m",time:"45 min",goal:"Write the kind of check monitoring systems call: clear output, meaningful exit codes, safe failure.",steps:[
   ["Write check.sh that checks disk %, a URL returning 200, and a systemd unit being active. Use set -euo pipefail and a trap for cleanup.","curl -fsS -o /dev/null -w '%{http_code}' --max-time 5 https://example.com\nsystemctl is-active --quiet ssh && echo up"],
   ["Exit 0 for OK, 1 for WARNING, 2 for CRITICAL (Nagios convention). Print one summary line."],
   ["Lint it.","shellcheck check.sh"],
   ["Send a message on failure to a webhook (Slack/Teams incoming webhook URL kept in an environment variable, never in the script).","curl -fsS -X POST -H 'Content-Type: application/json' -d \"{\\\"text\\\":\\\"$MSG\\\"}\" \"$WEBHOOK_URL\""],
   ["Schedule it with a systemd timer (see the Linux project) or cron, and confirm it runs."]]}
 ]},
{id:"servers",group:"Foundations",title:"Web servers",blurb:"Nginx, Apache and IIS: virtual hosts, reverse proxy, TLS, caching, rewrites and production configs.",
 include:["servers/","edge_cases/postgresql_config_reference.md"],practice:["tasks/nginx/level_1.md","tasks/nginx/level_2.md","tasks/nginx/level_3.md","tasks/apache/level_1.md","tasks/apache/level_2.md","tasks/apache/level_3.md","labs/nginx_practice_lab.md","labs/apache_practice_lab.md","labs/nginx_config_recovery_photorec.md","edge_cases/nginx_edge_cases.md","edge_cases/apache_edge_cases.md"],
 quiz:[
  {q:"location /api/ { proxy_pass http://app/; } — what path does the backend receive for /api/users?",o:["/api/users","/users","/app/users","/api/api/users"],a:1,w:"A URI part on proxy_pass (the trailing /) replaces the matched location prefix. Without it the full path is passed."},
  {q:"Nginx returns 502 Bad Gateway. Most likely:",o:["Client sent a bad request","The upstream is down, refused the connection or sent an invalid response","TLS certificate expired","Rate limit hit"],a:1,w:"504 is an upstream timeout; 502 is a bad or missing upstream response. Check the error log and whether the app is listening."},
  {q:"Before reloading a config in production you should run:",o:["nginx -t / apachectl configtest","systemctl restart","kill -9","Nothing"],a:0,w:"A syntax error on restart takes the site down; reload with a validated config keeps old workers running."},
  {q:"Clients get 413 Request Entity Too Large on uploads through nginx. Fix:",o:["Increase worker_connections","Raise client_max_body_size","Enable gzip","Add keepalive"],a:1,w:"The default is 1m. Set it in http, server or location context."},
  {q:"Default identity of an IIS application pool:",o:["LocalSystem","NetworkService","ApplicationPoolIdentity","Administrator"],a:2,w:"A virtual account per pool, IIS AppPool\\<name>, which you grant NTFS rights to."}],
 projects:[
  {t:"Nginx load balancer in front of two app containers",lvl:"m",time:"40 min",goal:"Proxy and balance traffic, then pull one backend and watch failover.",steps:[
   ["Create nginx.conf.","cat > nginx.conf <<'C'\nevents {}\nhttp {\n  upstream app { server app1:80 max_fails=2 fail_timeout=10s; server app2:80; }\n  server {\n    listen 80;\n    location / { proxy_pass http://app; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; }\n  }\n}\nC"],
   ["Start two backends and the proxy.","docker network create lb\ndocker run -d --name app1 --network lb traefik/whoami\ndocker run -d --name app2 --network lb traefik/whoami\ndocker run -d --name lb --network lb -p 8080:80 -v $PWD/nginx.conf:/etc/nginx/nginx.conf:ro nginx:1.27"],
   ["Hit it repeatedly and watch the Hostname alternate.","for i in 1 2 3 4; do curl -s localhost:8080 | grep Hostname; done"],
   ["Stop app2, repeat, and read the nginx error log. Then try least_conn and ip_hash.","docker stop app2; for i in 1 2 3; do curl -s localhost:8080 | grep Hostname; done; docker logs lb 2>&1 | tail -3"]]},
  {t:"HTTPS with your own local CA",lvl:"m",time:"40 min",goal:"Issue a certificate from a private CA, serve it, redirect HTTP to HTTPS, and inspect it like a pro.",steps:[
   ["Create a CA and a server certificate with a SAN.","openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -days 30 -subj '/CN=Lab CA'\nopenssl req -newkey rsa:2048 -nodes -keyout site.key -out site.csr -subj '/CN=app.lab.test'\nprintf 'subjectAltName=DNS:app.lab.test' > san.ext\nopenssl x509 -req -in site.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out site.crt -days 30 -extfile san.ext"],
   ["Serve it with nginx: listen 443 ssl with ssl_certificate and ssl_certificate_key; a port-80 server that returns 301 to https; add the Strict-Transport-Security header."],
   ["Test with your CA trusted only for this command.","curl --cacert ca.crt --resolve app.lab.test:443:127.0.0.1 https://app.lab.test -I\nopenssl s_client -connect 127.0.0.1:443 -servername app.lab.test </dev/null | openssl x509 -noout -subject -issuer -ext subjectAltName"],
   ["Break it: request with a name not in the SAN and read the curl error."]]},
  {t:"Error-code drill: 502, 504 and 413 on purpose",lvl:"b",time:"30 min",goal:"Learn to recognise each failure from the client and the server logs.",steps:[
   ["Point proxy_pass at a port nothing listens on, reload, and curl: 502. Read 'connect() failed (111: Connection refused)' in the error log."],
   ["Proxy to a backend that sleeps longer than proxy_read_timeout (set it to 3s): 504.","docker run -d --name slow --network lb python:3.12-slim python -c \"import http.server,time\nclass H(http.server.BaseHTTPRequestHandler):\n  def do_GET(s): time.sleep(10); s.send_response(200); s.end_headers()\nhttp.server.HTTPServer(('',80),H).serve_forever()\""],
   ["Upload a 5 MB file with the default limit: 413. Then raise client_max_body_size.","head -c 5M /dev/urandom > big.bin && curl -s -o /dev/null -w '%{http_code}\\n' -F f=@big.bin localhost:8080/"],
   ["Write a one-line note per code: what the client sees, the log line, the usual fix."]]}
 ]},
{id:"cloud",group:"Cloud",title:"Cloud fundamentals",blurb:"Data centres, virtualisation, service models, HA/DR, landing zones, FinOps, across AWS, Azure and GCP.",
 include:["cloud/"],practice:["tasks/cloud/level_1.md","tasks/cloud/level_2.md","tasks/cloud/level_3.md","labs/cloud_practice_lab.md","edge_cases/cloud_edge_cases.md"],
 quiz:[
  {q:"In PaaS (e.g. Azure App Service), who patches the operating system?",o:["You","The cloud provider","Nobody","Your ISP"],a:1,w:"Shared responsibility: in PaaS the provider manages OS and runtime; you own code, config, data and identity."},
  {q:"RPO of 15 minutes means:",o:["Service must be back within 15 minutes","You can lose at most 15 minutes of data","Backups take 15 minutes","Failover happens every 15 minutes"],a:1,w:"RPO = acceptable data loss; RTO = acceptable downtime."},
  {q:"Spreading VMs across availability zones protects against:",o:["A whole-region outage","A single data centre failure within the region","Accidental deletion","Application bugs"],a:1,w:"Region failures need multi-region designs; deletions need backups and locks."},
  {q:"A workload runs 24/7 at steady load. The biggest cost lever is usually:",o:["Spot instances","Reserved instances / savings plans","Bigger instances","More regions"],a:1,w:"Commitments give large discounts for predictable usage; spot suits interruptible work."},
  {q:"Horizontal scaling means:",o:["A bigger VM","More instances behind a load balancer","More disk","Moving regions"],a:1,w:"Scale out/in vs scale up/down. Horizontal needs stateless app tiers."}],
 projects:[
  {t:"Price the same 3-tier app on two clouds",lvl:"b",time:"40 min",goal:"Learn what actually drives a cloud bill by estimating one design in the Azure and AWS pricing calculators.",steps:[
   ["Design: 2 web VMs (2 vCPU/8 GB), 1 managed PostgreSQL (2 vCore, 100 GB), a load balancer, 500 GB egress per month, 1 TB of object storage."],
   ["Estimate it at azure.microsoft.com/pricing/calculator and calculator.aws in the same region type (e.g. Central India / Mumbai)."],
   ["Change one thing at a time: 1-year reservation, zone redundancy for the database, egress doubling. Record the effect of each."],
   ["Write a one-paragraph recommendation with the two biggest cost drivers."]]},
  {t:"Write an HA/DR design for a real service",lvl:"m",time:"60 min",goal:"Produce the document an architect review would expect: tiers, RPO/RTO, failure modes, runbook.",steps:[
   ["Pick a service (your team's app or the 3-tier app above). List each component and its current redundancy."],
   ["Set RPO/RTO targets with the business impact for each, and pick a pattern: backup/restore, pilot light, warm standby or active-active."],
   ["Draw an ASCII diagram of the primary and DR regions, including DNS/traffic manager, data replication and secrets."],
   ["Write the failover runbook in numbered steps, and the test plan (how and how often you prove it works)."]]},
  {t:"Landing-zone guardrails with management groups and policy",lvl:"a",time:"45 min",goal:"Build the governance skeleton of a landing zone in Azure. Management groups and policy assignments are free.",steps:[
   ["Create a small hierarchy (needs management group permissions in your tenant; use a sandbox tenant if possible).","az account management-group create --name mg-lab --display-name 'Lab root'\naz account management-group create --name mg-lab-sandbox --parent mg-lab"],
   ["Move a sandbox subscription under it.","az account management-group subscription add --name mg-lab-sandbox --subscription <SUB_ID>"],
   ["Assign the built-in 'Allowed locations' policy at the management group.","az policy assignment create --name allowed-locations \\\n  --policy e56962a6-4747-49cd-b67b-bf8b01975c4c \\\n  --scope /providers/Microsoft.Management/managementGroups/mg-lab \\\n  --params '{\"listOfAllowedLocations\":{\"value\":[\"centralindia\",\"southindia\"]}}'"],
   ["Try to create a resource group in eastus in that subscription and read the denial. Then clean up the assignment and groups."]]}
 ]},
{id:"aws",group:"Cloud",title:"AWS",blurb:"AWS terms with Azure equivalents, core services and when to use each, scenarios and the CLI.",
 include:["aws/"],practice:[],
 quiz:[
  {q:"Security groups vs network ACLs:",o:["Both stateless","Security groups are stateful and attach to ENIs; NACLs are stateless and attach to subnets","NACLs are stateful","Security groups only allow outbound"],a:1,w:"With NACLs you must allow return traffic (ephemeral ports) explicitly."},
  {q:"How should an EC2 instance get permission to read an S3 bucket?",o:["Access keys in ~/.aws/credentials","An IAM role attached via an instance profile","The root user","A bucket made public"],a:1,w:"The instance gets short-lived credentials from IMDS automatically. Enforce IMDSv2."},
  {q:"RDS Multi-AZ vs read replicas:",o:["Same thing","Multi-AZ is for high availability with automatic failover; read replicas scale reads","Read replicas give automatic failover only","Multi-AZ scales writes"],a:1,w:"A read replica can be promoted manually; Multi-AZ standby (instance deployments) does not serve reads."},
  {q:"After an RDS point-in-time restore, how do applications reach the restored data?",o:["Same endpoint automatically","The restore creates a new instance with a new endpoint; you repoint the app or swap names","Through the old snapshot","Via S3"],a:1,w:"Restores never overwrite the source. Plan DNS/config changes, security groups and parameter groups for the new instance."},
  {q:"S3 Block Public Access is on at the account level, and an object ACL says public-read. The object is:",o:["Public","Not public: Block Public Access overrides ACLs and policies","Public only over HTTP","Deleted"],a:1,w:"BPA is the guardrail; leave it on and use CloudFront with origin access control for public content."}],
 projects:[
  {t:"Day-one account guardrails",lvl:"b",time:"30 min",goal:"Make a new or free-tier account safe before you build anything.",steps:[
   ["Enable MFA on the root user, then stop using root. Create an admin via IAM Identity Center (or an IAM user only for this lab)."],
   ["Create a monthly budget alert with the CLI.","aws budgets create-budget --account-id <ACCOUNT_ID> \\\n  --budget '{\"BudgetName\":\"lab-5usd\",\"BudgetLimit\":{\"Amount\":\"5\",\"Unit\":\"USD\"},\"TimeUnit\":\"MONTHLY\",\"BudgetType\":\"COST\"}' \\\n  --notifications-with-subscribers '[{\"Notification\":{\"NotificationType\":\"ACTUAL\",\"ComparisonOperator\":\"GREATER_THAN\",\"Threshold\":80},\"Subscribers\":[{\"SubscriptionType\":\"EMAIL\",\"Address\":\"you@example.com\"}]}]'"],
   ["Confirm S3 account-level Block Public Access and default EBS encryption.","aws s3control get-public-access-block --account-id <ACCOUNT_ID>\naws ec2 get-ebs-encryption-by-default"],
   ["Check that CloudTrail event history shows your actions, and note which region your console is in."]]},
  {t:"RDS backup and point-in-time restore drill",lvl:"m",time:"60 min",goal:"Practise the restore you would do in a real incident: snapshot, PITR to a new instance, verify data, clean up.",steps:[
   ["Create a small PostgreSQL instance with automated backups (free-tier classes; two instances at once use double free-tier hours).","aws rds create-db-instance --db-instance-identifier lab-db --engine postgres \\\n  --db-instance-class db.t4g.micro --allocated-storage 20 \\\n  --master-username labadmin --manage-master-user-password \\\n  --backup-retention-period 1 --no-publicly-accessible\naws rds wait db-instance-available --db-instance-identifier lab-db"],
   ["Connect from a bastion or Cloud9/EC2 in the same VPC, create a table and insert rows. Note the time, then delete some rows ('the incident')."],
   ["Take a manual snapshot, then restore to the moment before the incident as a new instance.","aws rds create-db-snapshot --db-instance-identifier lab-db --db-snapshot-identifier lab-db-manual\naws rds restore-db-instance-to-point-in-time --source-db-instance-identifier lab-db \\\n  --target-db-instance-identifier lab-db-pitr --restore-time 2026-11-15T10:20:00Z \\\n  --db-instance-class db.t4g.micro --no-publicly-accessible"],
   ["Connect to lab-db-pitr's new endpoint and confirm the deleted rows exist. Write down what changed: endpoint, security group, parameter group."],
   ["Clean up everything.","aws rds delete-db-instance --db-instance-identifier lab-db-pitr --skip-final-snapshot\naws rds delete-db-instance --db-instance-identifier lab-db --skip-final-snapshot\naws rds delete-db-snapshot --db-snapshot-identifier lab-db-manual"]]},
  {t:"Two-AZ web tier behind an Application Load Balancer",lvl:"m",time:"60 min",goal:"Build the most common AWS pattern by hand once, so templates make sense later.",steps:[
   ["In the default VPC, create a security group for the ALB (80 from anywhere) and one for instances (80 only from the ALB security group)."],
   ["Launch two t3.micro/t4g.micro instances in different AZs with user data that installs nginx and writes the instance ID into index.html (read it from IMDSv2)."],
   ["Create a target group with health check '/', register both instances, then create the ALB in two subnets with a listener on 80."],
   ["curl the ALB DNS name repeatedly to see both IDs; stop one instance and watch the target health change.","for i in $(seq 6); do curl -s http://<alb-dns>/; done"],
   ["Delete the ALB, target group and instances."]]}
 ]},
{id:"azure",group:"Cloud",title:"Microsoft Azure",blurb:"DevOps-on-Azure handbook, services and SKUs, deep dives, glossary, AZ-104/AZ-305/SC-300 prep, RBAC and hands-on labs.",
 include:["azure/","azure-services/","azure-glossary/","quick-reference/azure_rbac_notes.md"],practice:["azure labs/README.md","azure labs/batch-1-foundations-and-core-infrastructure.md","azure labs/batch-2-security-identity-and-networking.md","azure labs/batch-3-containers-databases-and-messaging.md","azure labs/batch-4-serverless-cicd-and-iac.md","azure labs/batch-5-monitoring-governance-and-cost.md","azure labs/batch-6-advanced-architecture-patterns.md"],
 extra:[["Azure Networking presentation","../azure/presentation/index.html"]],
 quiz:[
  {q:"Order the Azure scopes from broadest to narrowest:",o:["Subscription, management group, resource group, resource","Management group, subscription, resource group, resource","Resource group, subscription, tenant, resource","Tenant, resource group, subscription, resource"],a:1,w:"RBAC and Policy assigned at a scope inherit downwards."},
  {q:"What can the built-in Contributor role NOT do?",o:["Create VMs","Delete resource groups","Assign roles to others","Change NSG rules"],a:2,w:"Role assignment needs Owner, User Access Administrator or Role Based Access Control Administrator."},
  {q:"Main benefit of a managed identity:",o:["Cheaper VMs","The app gets Entra ID tokens without any stored secret","Faster network","Multi-region failover"],a:1,w:"Azure rotates the credentials; you grant the identity RBAC roles like any principal."},
  {q:"An NSG on the subnet allows port 443, but the NSG on the NIC denies it. Inbound 443 is:",o:["Allowed","Denied: both NSGs must allow it","Allowed only from the VNet","Logged"],a:1,w:"Inbound is evaluated subnet NSG then NIC NSG; traffic must pass both."},
  {q:"Which storage redundancy survives a zone failure but stays in one region?",o:["LRS","ZRS","GRS","RA-GRS only"],a:1,w:"ZRS replicates across three zones. GRS/GZRS add a paired region."}],
 projects:[
  {t:"Secretless app: managed identity reads Key Vault",lvl:"m",time:"45 min",goal:"Prove a VM can fetch a secret with no credentials anywhere, using RBAC on Key Vault.",steps:[
   ["Create a resource group, a Key Vault in RBAC mode, and a secret.","RG=rg-mi-lab; LOC=centralindia; KV=kvmilab$RANDOM\naz group create -n $RG -l $LOC\naz keyvault create -g $RG -n $KV --enable-rbac-authorization true\naz role assignment create --assignee $(az ad signed-in-user show --query id -o tsv) --role 'Key Vault Secrets Officer' --scope $(az keyvault show -n $KV --query id -o tsv)\naz keyvault secret set --vault-name $KV -n db-password --value 'S3cret-lab'"],
   ["Create a small Linux VM with a system-assigned identity and give it 'Key Vault Secrets User' on the vault.","az vm create -g $RG -n vm-mi --image Ubuntu2204 --size Standard_B1s --assign-identity --generate-ssh-keys\naz role assignment create --assignee $(az vm show -g $RG -n vm-mi --query identity.principalId -o tsv) --role 'Key Vault Secrets User' --scope $(az keyvault show -n $KV --query id -o tsv)"],
   ["On the VM, get a token from the instance metadata service and read the secret.","TOKEN=$(curl -s -H Metadata:true 'http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&resource=https://vault.azure.net' | jq -r .access_token)\ncurl -s -H \"Authorization: Bearer $TOKEN\" \"https://<KV>.vault.azure.net/secrets/db-password?api-version=7.4\" | jq -r .value"],
   ["Remove the role assignment, wait a few minutes, and confirm a 403. Then delete the resource group.","az group delete -n $RG --yes --no-wait"]]},
  {t:"Governance starter: tags, budget and a lock",lvl:"b",time:"30 min",goal:"Apply the three guardrails every subscription should have.",steps:[
   ["Require an 'owner' tag on resource groups with a built-in policy (search the definition, then assign at subscription scope).","az policy definition list --query \"[?displayName=='Require a tag on resource groups'].name\" -o tsv"],
   ["Try creating a resource group without the tag (denied), then with --tags owner=you."],
   ["Create a budget with an 80% alert in Cost Management (portal) for the subscription or a resource group."],
   ["Add a CanNotDelete lock to an important resource group and try to delete it.","az lock create -n no-delete -g <rg> --lock-type CanNotDelete"]]},
  {t:"Hub-and-spoke with peering and an NSG",lvl:"a",time:"60 min",goal:"Build the standard enterprise network topology and verify traffic flow with Network Watcher.",steps:[
   ["Create hub (10.0.0.0/16) and two spoke VNets (10.1.0.0/16, 10.2.0.0/16), each with a workload subnet."],
   ["Peer each spoke with the hub in both directions. Note that spoke-to-spoke traffic does not flow through peering transitively.","az network vnet peering create -g $RG -n hub-to-s1 --vnet-name vnet-hub --remote-vnet vnet-s1 --allow-vnet-access\naz network vnet peering create -g $RG -n s1-to-hub --vnet-name vnet-s1 --remote-vnet vnet-hub --allow-vnet-access"],
   ["Put a B1s VM in each spoke, attach an NSG that blocks port 22 from the other spoke, and test with Network Watcher IP flow verify.","az network watcher test-ip-flow -g $RG --vm vm-s1 --direction Inbound --protocol TCP --local 10.1.0.4:22 --remote 10.2.0.4:5000"],
   ["Write down how you would enable spoke-to-spoke traffic (firewall/NVA in the hub with UDRs, or Virtual WAN). Delete the resource group."]]}
 ]},
{id:"azure-ai",group:"Cloud",title:"Azure AI",blurb:"AI vocabulary for DevOps, Azure OpenAI and Microsoft Foundry, and Azure AI Search.",
 include:["azure-ai/"],practice:[],
 quiz:[
  {q:"In an LLM API, temperature controls:",o:["Cost","Randomness of the output","Context length","Rate limit"],a:1,w:"Low temperature for deterministic tasks like extraction; higher for creative text."},
  {q:"RAG (retrieval-augmented generation) means:",o:["Retraining the model on your data","Retrieving relevant documents at query time and putting them in the prompt","Running the model on GPUs","Caching answers"],a:1,w:"It grounds answers in current data without fine-tuning."},
  {q:"Azure OpenAI throttles you with HTTP 429. Which quota is usually exceeded?",o:["Storage","Tokens per minute (TPM) or requests per minute for the deployment","VM cores","Public IPs"],a:1,w:"Quota is per deployment and region; use retries with backoff, provisioned throughput or more deployments."},
  {q:"Vector search in Azure AI Search compares:",o:["Exact keywords","Embeddings (numeric vectors) by similarity","File names","Regex patterns"],a:1,w:"Hybrid search combines keyword (BM25) and vector results, often with semantic ranking."}],
 projects:[
  {t:"Call a deployed model from the command line",lvl:"m",time:"30 min",goal:"Deploy a chat model in Azure OpenAI / Foundry and call it with curl and Entra ID auth instead of keys.",steps:[
   ["Create an Azure OpenAI (Foundry) resource and deploy a chat model in the portal; note the endpoint and deployment name."],
   ["Grant yourself 'Cognitive Services OpenAI User' on the resource, then call it with a token.","TOKEN=$(az account get-access-token --resource https://cognitiveservices.azure.com --query accessToken -o tsv)\ncurl -s \"$ENDPOINT/openai/deployments/$DEPLOYMENT/chat/completions?api-version=2024-10-21\" \\\n  -H \"Authorization: Bearer $TOKEN\" -H 'Content-Type: application/json' \\\n  -d '{\"messages\":[{\"role\":\"user\",\"content\":\"Explain an NSG in one sentence.\"}],\"max_tokens\":80}' | jq -r '.choices[0].message.content'"],
   ["Change temperature between 0 and 1 and compare outputs for the same prompt. Check token usage in the response."],
   ["Disable key-based auth on the resource (disableLocalAuth) and confirm your token call still works."]]},
  {t:"Mini RAG over your own notes",lvl:"a",time:"90 min",goal:"Index a few of these markdown notes in Azure AI Search with vectors and answer questions grounded in them.",steps:[
   ["Create an Azure AI Search service (Free tier if available) and an embedding model deployment."],
   ["Split three notes into chunks by heading, embed each chunk, and upload to an index with fields id, title, content and a vector field."],
   ["For a question, embed it, run a hybrid query, and send the top 3 chunks plus the question to the chat model with an instruction to answer only from them and cite the titles."],
   ["Ask something not in the notes and check that the model says it does not know. Delete the resources afterwards."]]}
 ]},
{id:"iac",group:"Cloud",title:"Infrastructure as Code",blurb:"Terraform on Azure, a reference 3-tier architecture, Terragrunt, and Bicep.",
 include:["terraform-azure-notes/","terraform-arch/","terragrunt-notes/","bicep/"],practice:["labs/bicep_practice_lab.md"],
 quiz:[
  {q:"What is Terraform state for?",o:["Storing provider plugins","Mapping your configuration to real resource IDs and tracking their attributes","Caching downloads","Logging"],a:1,w:"Treat it as sensitive (it can contain secrets) and store it remotely with locking."},
  {q:"With the azurerm backend, how is state locked?",o:["A DynamoDB table","A blob lease on the state file","A local .lock file","It is not locked"],a:1,w:"Concurrent applies fail fast instead of corrupting state."},
  {q:"terraform plan shows '-/+ must be replaced' for a resource after you changed one attribute. Why?",o:["A bug","That attribute cannot be updated in place (ForceNew), so Terraform destroys and recreates","State is corrupted","Provider version mismatch"],a:1,w:"Check before applying: replacement of databases or disks can mean data loss. Use lifecycle prevent_destroy where needed."},
  {q:"The Bicep equivalent of terraform plan is:",o:["az deployment group what-if","bicep build","az group export","az deployment validate only"],a:0,w:"what-if lists creates, modifies and deletes before deployment."},
  {q:"Terragrunt mainly solves:",o:["Writing providers","Repeating backend, provider and variable config across many environments and modules (DRY)","Running tests","Drift detection only"],a:1,w:"It wraps Terraform with include/dependency blocks so each environment folder stays tiny."}],
 projects:[
  {t:"Terraform with remote state in Azure Storage",lvl:"b",time:"45 min",goal:"Set up the backend every team needs, then plan, apply and destroy a small stack.",steps:[
   ["Create the state storage once (outside Terraform).","az group create -n rg-tfstate -l centralindia\naz storage account create -g rg-tfstate -n tfstate$RANDOM --sku Standard_LRS --allow-blob-public-access false\naz storage container create --account-name <sa> -n tfstate --auth-mode login"],
   ["Write main.tf with the azurerm backend (use_azuread_auth = true) and a resource group plus storage account."],
   ["Run the workflow and inspect the state.","terraform init\nterraform plan -out tfplan\nterraform apply tfplan\nterraform state list"],
   ["Run two applies at once from two terminals and read the lock error. Then terraform destroy."]]},
  {t:"Modules, two environments and an import",lvl:"m",time:"60 min",goal:"Structure code the way real repos do and bring an existing resource under management.",steps:[
   ["Move the resources into modules/app with variables for name prefix and SKU; create envs/dev and envs/prod that call it with different tfvars and separate state keys."],
   ["Create a storage account by hand in the portal, then import it with an import block and generate config.","import {\n  to = azurerm_storage_account.legacy\n  id = \"/subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.Storage/storageAccounts/<name>\"\n}\n# terraform plan -generate-config-out=generated.tf"],
   ["Change a tag in the portal (drift) and see how plan reports it."],
   ["Add a lifecycle { prevent_destroy = true } to the imported account and try terraform destroy."]]},
  {t:"Rebuild the same stack in Bicep with what-if",lvl:"m",time:"45 min",goal:"Compare the two IaC tools on identical infrastructure.",steps:[
   ["Write main.bicep with parameters for location and prefix, a storage account and an App Service plan."],
   ["Preview, deploy and re-preview (should show no changes).","az deployment group what-if -g rg-bicep-lab -f main.bicep -p prefix=lab\naz deployment group create -g rg-bicep-lab -f main.bicep -p prefix=lab"],
   ["Change the SKU, run what-if again, and read the Modify entry."],
   ["Write down three differences you noticed between Bicep and Terraform (state, preview, multi-cloud, modules)."]]}
 ]},
{id:"power-platform",group:"Cloud",title:"Power Platform",blurb:"Power Automate: triggers, approvals, connectors and production practices.",
 include:["power-platform/"],practice:[],
 quiz:[
  {q:"A flow that should run when a file is added to SharePoint uses:",o:["A scheduled trigger","An automated trigger ('When a file is created')","An instant trigger","A desktop flow"],a:1,w:"Automated = event-based, scheduled = time-based, instant = manual button or call."},
  {q:"Best way to move flows from dev to prod:",o:["Export/import individual flows by hand","Solutions with environment variables and connection references","Copy-paste","Share the flow with prod users"],a:1,w:"Solutions make flows ALM-friendly and deployable from pipelines."},
  {q:"A flow fails intermittently on an API with throttling. Fix:",o:["Remove the action","Configure retry policy and concurrency control","Run it more often","Add a delay of 1 hour"],a:1,w:"Default retries exist; tune them and limit concurrency on loops."}],
 projects:[
  {t:"Approval flow for a deployment request",lvl:"b",time:"40 min",goal:"Build an approval that posts the outcome back to Teams.",steps:[
   ["Create a Microsoft Forms form: service name, environment, change description."],
   ["Flow: When a new response is submitted > Get response details > Start and wait for an approval (assign to yourself)."],
   ["Condition on the outcome; post an Adaptive Card or message to a Teams channel with approver and comments."],
   ["Add error handling: a Scope with 'Configure run after' on failure that sends you an email."]]},
  {t:"Scheduled daily report",lvl:"b",time:"30 min",goal:"A recurrence flow that collects data and emails a summary.",steps:[
   ["Recurrence trigger at 09:00 IST on weekdays."],
   ["Get items from a SharePoint list (or Excel table) filtered to open items using an OData filter."],
   ["Create an HTML table and send it by email only when there are items (condition on length())."],
   ["Put the flow in a solution with an environment variable for the recipient address."]]}
 ]},
{id:"docker",group:"Containers",title:"Docker & containers",blurb:"VMs vs containers, Docker internals, Compose, and the Dockerfile handbook with 115 examples across stacks.",
 include:["docker/"],practice:[],
 quiz:[
  {q:"Why copy package.json and install dependencies before copying the rest of the source?",o:["Smaller image","Layer caching: dependencies are rebuilt only when the manifest changes","Security","Required by npm"],a:1,w:"Order Dockerfile steps from least to most frequently changing."},
  {q:"CMD vs ENTRYPOINT:",o:["Identical","ENTRYPOINT sets the executable; CMD supplies default arguments that docker run can override","CMD runs at build time","ENTRYPOINT is deprecated"],a:1,w:"Use the exec (JSON array) form so signals reach your process as PID 1."},
  {q:"Two containers on the default bridge network cannot reach each other by name. Fix:",o:["Use --link","Put them on a user-defined network, which has built-in DNS","Disable the firewall","Use host networking always"],a:1,w:"User-defined networks use Docker's embedded DNS at 127.0.0.11."},
  {q:"The most effective way to shrink a compiled-language image:",o:["Delete apt cache only","Multi-stage build: compile in one stage, copy only the binary into a minimal runtime image","Use --squash","Compress layers"],a:1,w:"Distroless or scratch runtimes also reduce attack surface."},
  {q:"Data in a container's writable layer after docker rm is:",o:["Kept","Lost, unless it was in a volume or bind mount","Moved to the image","Backed up automatically"],a:1,w:"Use named volumes for databases and stateful data."}],
 projects:[
  {t:"Containerise an app properly: multi-stage, non-root, small",lvl:"b",time:"45 min",goal:"Take a small Python or Node app from a naive Dockerfile to a production-grade one and measure the difference.",steps:[
   ["Write a naive Dockerfile (FROM python:3.12, COPY . ., pip install, CMD) for a tiny Flask/FastAPI app and note the image size.","docker build -t app:naive . && docker images app"],
   ["Rewrite it: slim base, dependencies layer first, multi-stage for build tools, a non-root USER, HEALTHCHECK, exec-form CMD, and a .dockerignore."],
   ["Compare size and rebuild time after changing only app code.","docker build -t app:good . && docker images app\ndocker history app:good"],
   ["Confirm it does not run as root.","docker run --rm app:good id"]]},
  {t:"Compose stack with health-gated startup",lvl:"m",time:"45 min",goal:"App + PostgreSQL + Redis where the app starts only after the database is truly ready.",steps:[
   ["Write compose.yaml with three services; postgres gets a named volume and a healthcheck.","services:\n  db:\n    image: postgres:16\n    environment: { POSTGRES_PASSWORD: lab }\n    volumes: [pgdata:/var/lib/postgresql/data]\n    healthcheck: { test: [\"CMD-SHELL\",\"pg_isready -U postgres\"], interval: 5s, retries: 10 }\n  cache: { image: redis:7 }\n  app:\n    build: .\n    depends_on: { db: { condition: service_healthy }, cache: { condition: service_started } }\n    ports: [\"8000:8000\"]\nvolumes: { pgdata: {} }"],
   ["Bring it up and watch the order of events.","docker compose up -d && docker compose ps && docker compose logs -f app"],
   ["Prove persistence: write a row, run docker compose down (not -v), up again, and read it back. Then down -v and see it gone."],
   ["Add a .env file for secrets and environment-specific values; check docker compose config output."]]},
  {t:"Scan and harden an image",lvl:"m",time:"40 min",goal:"Find vulnerabilities, then reduce what an attacker could do inside the container.",steps:[
   ["Scan your image with Trivy (no install needed).","docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.57.1 image app:good"],
   ["Rebase onto a smaller base (slim, alpine or distroless) and rescan; compare the HIGH/CRITICAL count."],
   ["Run with a read-only root filesystem, no capabilities and no privilege escalation.","docker run --rm --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 8000:8000 app:good"],
   ["Fix whatever breaks (usually a writable path) and record the final run flags."]]}
 ]},
{id:"kubernetes",group:"Containers",title:"Kubernetes",blurb:"Architecture, workloads, networking, storage, Helm, security, observability, GitOps and CKA/CKAD topics.",
 include:["kubernetes/","commands/kubernetes_commands_reference.md"],practice:[],
 quiz:[
  {q:"A pod is in CrashLoopBackOff. First command to see why the last run died?",o:["kubectl get nodes","kubectl logs <pod> --previous","kubectl delete pod","kubectl top pod"],a:1,w:"Also kubectl describe pod for events, exit codes and OOMKilled."},
  {q:"Readiness vs liveness probe:",o:["Same","Readiness removes the pod from Service endpoints when failing; liveness restarts the container","Liveness removes from Service","Readiness restarts"],a:1,w:"A too-aggressive liveness probe causes restart storms under load."},
  {q:"A container exceeds its memory limit. What happens?",o:["It is throttled","It is OOMKilled","Nothing","The node reboots"],a:1,w:"CPU over limit is throttled; memory over limit is killed. Requests drive scheduling."},
  {q:"Roll back a bad Deployment release:",o:["kubectl rollout undo deployment/<name>","kubectl delete deployment","kubectl apply --rollback","helm uninstall"],a:0,w:"kubectl rollout history shows revisions; Helm has helm rollback."},
  {q:"Which Service type opens the same port on every node?",o:["ClusterIP","NodePort","Headless","ExternalName"],a:1,w:"LoadBalancer builds on NodePort; ClusterIP is internal only."}],
 projects:[
  {t:"Deploy, update and roll back on a local cluster",lvl:"b",time:"45 min",goal:"The core loop: Deployment, Service, ConfigMap, rolling update, rollback.",steps:[
   ["Create a kind cluster.","kind create cluster --name k8slab\nkubectl get nodes"],
   ["Deploy and expose an app.","kubectl create deployment web --image=nginx:1.26 --replicas=3\nkubectl expose deployment web --port 80\nkubectl port-forward svc/web 8080:80"],
   ["Roll out a new version and watch it.","kubectl set image deployment/web nginx=nginx:1.27\nkubectl rollout status deployment/web\nkubectl rollout history deployment/web"],
   ["Deploy a broken image tag, watch the rollout stall, then undo.","kubectl set image deployment/web nginx=nginx:does-not-exist\nkubectl get pods\nkubectl rollout undo deployment/web"]]},
  {t:"Break it three ways: CrashLoop, OOMKilled, failing readiness",lvl:"m",time:"45 min",goal:"See each failure mode in kubectl output so you recognise it instantly on call.",steps:[
   ["CrashLoopBackOff: run a container that exits.","kubectl run crash --image=busybox -- sh -c 'echo boom; exit 1'\nkubectl get pod crash -w\nkubectl logs crash --previous"],
   ["OOMKilled: set a 32Mi memory limit and allocate more.","kubectl run oom --image=polinux/stress --overrides='{\"spec\":{\"containers\":[{\"name\":\"oom\",\"image\":\"polinux/stress\",\"args\":[\"stress\",\"--vm\",\"1\",\"--vm-bytes\",\"100M\"],\"resources\":{\"limits\":{\"memory\":\"32Mi\"}}}]}}'\nkubectl describe pod oom | grep -A3 'Last State'"],
   ["Failing readiness: add a readinessProbe on path /nope to the web Deployment and see endpoints disappear.","kubectl get endpoints web"],
   ["For each, write the symptom, the command that revealed it, and the fix."]]},
  {t:"Autoscale with HPA and generate load",lvl:"m",time:"45 min",goal:"Install metrics-server, autoscale on CPU, and watch replicas react.",steps:[
   ["Install metrics-server (kind needs insecure kubelet TLS for the lab).","kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml\nkubectl -n kube-system patch deployment metrics-server --type=json -p '[{\"op\":\"add\",\"path\":\"/spec/template/spec/containers/0/args/-\",\"value\":\"--kubelet-insecure-tls\"}]'"],
   ["Deploy the HPA example app with CPU requests and an autoscaler.","kubectl create deployment php-apache --image=registry.k8s.io/hpa-example\nkubectl set resources deployment php-apache --requests=cpu=200m\nkubectl expose deployment php-apache --port 80\nkubectl autoscale deployment php-apache --cpu-percent=50 --min=1 --max=6"],
   ["Generate load and watch.","kubectl run load --rm -it --image=busybox -- sh -c 'while true; do wget -q -O- http://php-apache; done'\nkubectl get hpa php-apache -w"],
   ["Stop the load and time the scale-down (stabilisation window). Delete the cluster when done.","kind delete cluster --name k8slab"]]}
 ]},
{id:"cicd",group:"Delivery",title:"CI/CD pipelines",blurb:"64 pipeline scenarios side by side in GitHub Actions, Azure DevOps and AWS, plus CI/CD fundamentals and per-stack pipelines.",
 include:["cicd-pipelines/","ci_cd/"],practice:[],
 quiz:[
  {q:"Continuous delivery vs continuous deployment:",o:["Same","Delivery keeps every change releasable with a manual release step; deployment releases automatically","Deployment needs manual approval","Delivery skips tests"],a:1,w:"Both need strong automated testing; deployment removes the human gate."},
  {q:"Best way for a pipeline to authenticate to Azure or AWS:",o:["Long-lived keys in pipeline secrets","OIDC federation (workload identity) with short-lived tokens","Personal credentials","Keys in the repo"],a:1,w:"No secret to leak or rotate; trust is scoped to repo/branch/environment."},
  {q:"'Build once, deploy many' means:",o:["Build separately for each environment","Build one immutable artifact and promote the same one through environments","Deploy only once","Use one pipeline for all repos"],a:1,w:"Environment differences come from config, not rebuilds, so what you tested is what you ship."},
  {q:"Cache vs artifact in CI:",o:["Same","A cache speeds up jobs and may be missing; an artifact is a guaranteed output passed between jobs or kept","Artifacts are faster","Caches are permanent"],a:1,w:"Never depend on a cache for correctness."},
  {q:"A test fails randomly 1 time in 20. Best response:",o:["Add automatic retries and move on","Quarantine it, track it, and fix the root cause (timing, shared state, order dependence)","Delete it","Ignore it"],a:1,w:"Flaky tests erode trust in the whole pipeline."}],
 projects:[
  {t:"GitHub Actions CI with a matrix and caching",lvl:"b",time:"40 min",goal:"A real CI workflow: lint, test on multiple versions, cache dependencies, upload a test report.",steps:[
   ["In a small Python or Node repo, add .github/workflows/ci.yml triggered on push and pull_request."],
   ["Add a matrix over two runtime versions and the setup action's built-in cache.","strategy:\n  matrix: { python: ['3.11','3.12'] }\nsteps:\n  - uses: actions/checkout@v4\n  - uses: actions/setup-python@v5\n    with: { python-version: '${{ matrix.python }}', cache: pip }\n  - run: pip install -r requirements.txt\n  - run: pytest --junitxml=report.xml"],
   ["Upload the report as an artifact with actions/upload-artifact@v4 (if: always())."],
   ["Push twice and compare the install step time with and without a cache hit."]]},
  {t:"Container pipeline: build, scan, push, deploy with approval",lvl:"m",time:"60 min",goal:"Build an image once, tag it by commit SHA, gate it with a scan, and promote it to an environment that needs approval.",steps:[
   ["Job build: docker/build-push-action pushing to ghcr.io/<owner>/<repo>:${{ github.sha }} with permissions packages: write."],
   ["Job scan: run Trivy on that exact tag and fail on CRITICAL.","- uses: aquasecurity/trivy-action@0.28.0\n  with: { image-ref: 'ghcr.io/${{ github.repository }}:${{ github.sha }}', severity: CRITICAL, exit-code: '1' }"],
   ["Create environments 'staging' and 'production' in repo settings; add yourself as required reviewer on production."],
   ["Deploy jobs (needs: scan) that 'deploy' the same tag (echo or kubectl set image on kind). Confirm production waits for your approval."]]},
  {t:"Secretless deploys: GitHub OIDC to Azure",lvl:"a",time:"45 min",goal:"Let a workflow log in to Azure with no client secret, scoped to one branch.",steps:[
   ["Create an app registration and service principal, and grant it Reader on a resource group.","APP_ID=$(az ad app create --display-name gh-oidc-lab --query appId -o tsv)\naz ad sp create --id $APP_ID\naz role assignment create --assignee $APP_ID --role Reader --scope /subscriptions/<sub>/resourceGroups/<rg>"],
   ["Add a federated credential for the main branch of your repo.","az ad app federated-credential create --id $APP_ID --parameters '{\"name\":\"gh-main\",\"issuer\":\"https://token.actions.githubusercontent.com\",\"subject\":\"repo:<owner>/<repo>:ref:refs/heads/main\",\"audiences\":[\"api://AzureADTokenExchange\"]}'"],
   ["Workflow: permissions id-token: write; azure/login@v2 with client-id, tenant-id, subscription-id (store as variables, not secrets); then az group show."],
   ["Run it from a different branch and confirm login fails because the subject does not match."]]}
 ]},
{id:"azure-devops",group:"Delivery",title:"Azure DevOps",blurb:"An enterprise CI/CD platform guide in 12 phases, from GitFlow to DR and compliance.",
 include:["azure-devops/"],practice:[],
 quiz:[
  {q:"The YAML pipeline hierarchy is:",o:["Jobs > stages > steps","Stages > jobs > steps","Steps > jobs > stages","Tasks > pipelines > jobs"],a:1,w:"Stages often map to environments; jobs run on agents; steps are tasks or scripts."},
  {q:"Where do you configure manual approval before deploying to production in YAML pipelines?",o:["In the YAML only","On the Environment (Approvals and checks)","In branch policies","In the release definition"],a:1,w:"Deployment jobs targeting that environment wait for the checks."},
  {q:"Recommended authentication for an Azure Resource Manager service connection:",o:["Service principal with secret","Workload identity federation","Personal access token","Managed identity of a Microsoft-hosted agent"],a:1,w:"No secret to expire or leak."},
  {q:"Build validation in a branch policy means:",o:["A pipeline must succeed on the PR before it can complete","Nightly builds","Manual testing","Code coverage only"],a:0,w:"Combine with required reviewers and linked work items."}],
 projects:[
  {t:"Multi-stage YAML pipeline with an approval gate",lvl:"m",time:"60 min",goal:"Build once, deploy to dev automatically and to prod after approval.",steps:[
   ["Create a free Azure DevOps organisation and project; import a small web app repo."],
   ["Write azure-pipelines.yml with stages Build (publish artifact), DeployDev and DeployProd using deployment jobs and environment: dev / prod."],
   ["In Pipelines > Environments > prod, add an Approvals check with yourself as approver."],
   ["Run the pipeline and approve prod. Note the artifact is downloaded, not rebuilt, in each deploy stage."]]},
  {t:"Branch policies on main",lvl:"b",time:"30 min",goal:"Make main safe: PR-only, build validation, reviewers and comment resolution.",steps:[
   ["Repos > Branches > main > Branch policies: require a minimum of 1 reviewer, check for comment resolution, and limit merge types (squash)."],
   ["Add a build validation policy using your pipeline."],
   ["Try to push directly to main (rejected), then open a PR from a feature branch and watch the policies gate completion."]]},
  {t:"Blue-green with App Service deployment slots",lvl:"m",time:"45 min",goal:"Zero-downtime release by deploying to a staging slot, warming up, and swapping.",steps:[
   ["Create an App Service plan (Standard S1 or higher, slots need it) and web app, then a staging slot.","az appservice plan create -g $RG -n plan-bg --sku S1 --is-linux\naz webapp create -g $RG -p plan-bg -n <app> --runtime 'NODE:20-lts'\naz webapp deployment slot create -g $RG -n <app> --slot staging"],
   ["Deploy v2 to the staging slot from the pipeline and test https://<app>-staging.azurewebsites.net."],
   ["Swap and verify; swap back to roll back.","az webapp deployment slot swap -g $RG -n <app> --slot staging --target-slot production"],
   ["Mark one app setting as a deployment slot setting and observe that it does not move with the swap. Delete the resource group (S1 is billed hourly)."]]}
 ]},
{id:"automation",group:"Delivery",title:"DevOps automation",blurb:"What to automate and why, AWS and Azure automation deep dives, best practices, and project ideas for your portfolio.",
 include:["devops_automation_notes/","devops_project_ideas.md"],practice:[],
 quiz:[
  {q:"Which task should you automate first?",o:["A yearly task that takes 5 minutes","A frequent, error-prone, well-understood task","Anything with a GUI","The most complex task"],a:1,w:"Frequency x pain x risk of human error. Understand it manually before automating."},
  {q:"Event-driven automation means:",o:["Running on a cron schedule","Reacting to events, e.g. EventBridge or Event Grid triggering a function when a resource changes","Manual runbooks","Polling every second"],a:1,w:"Cheaper and faster than polling for most reactive tasks."},
  {q:"Automation that changes production should first support:",o:["A GUI","A dry-run / what-if mode and logging","Running as root","Email"],a:1,w:"Plus idempotency, timeouts and clear rollback."}],
 projects:[
  {t:"Stop tagged dev VMs every evening",lvl:"m",time:"45 min",goal:"Save money with a scheduled function that stops instances tagged env=dev.",steps:[
   ["AWS: write a Lambda (Python) that finds running instances with tag env=dev and stops them.","import boto3\ndef handler(event, context):\n    ec2 = boto3.client('ec2')\n    r = ec2.describe_instances(Filters=[{'Name':'tag:env','Values':['dev']},{'Name':'instance-state-name','Values':['running']}])\n    ids = [i['InstanceId'] for res in r['Reservations'] for i in res['Instances']]\n    if ids and not event.get('dry_run'): ec2.stop_instances(InstanceIds=ids)\n    return {'stopped': ids}"],
   ["Give its role only ec2:DescribeInstances and ec2:StopInstances, and schedule it with EventBridge Scheduler at 20:00 Asia/Kolkata."],
   ["Test with {\"dry_run\": true} first, then for real on one tagged t3.micro."],
   ["Azure alternative: an Automation runbook or a Function with a timer trigger using a managed identity with 'Virtual Machine Contributor'."]]},
  {t:"Tag compliance report across a subscription",lvl:"b",time:"30 min",goal:"Find resources missing mandatory tags and produce a CSV for owners.",steps:[
   ["List resources missing an 'owner' tag.","az resource list --query \"[?tags.owner==null].{name:name,type:type,rg:resourceGroup}\" -o table"],
   ["Write a script that checks several required tags and writes a CSV.","az resource list -o json | jq -r '.[] | select(.tags.owner==null or .tags.env==null) | [.name,.type,.resourceGroup] | @csv' > untagged.csv"],
   ["Schedule it weekly in a pipeline and publish the CSV as an artifact."]]},
  {t:"Pick a portfolio project and scope it",lvl:"b",time:"30 min",goal:"Turn one idea from the project-ideas note into a one-page plan you can actually finish.",steps:[
   ["Pick one project from devops_project_ideas.md or devsecops_project_ideas.md that uses tools you want on your CV."],
   ["Write: problem, architecture diagram, tools, milestones for 2 weeks, and 'done' criteria."],
   ["Create the repo with a README containing that plan, and the first issue for milestone 1."]]}
 ]},
{id:"monitoring",group:"Delivery",title:"Monitoring & observability",blurb:"Prometheus, Grafana, Loki and the ELK stack: metrics, dashboards, logs and alerting.",
 include:["monitoring/"],practice:[],
 quiz:[
  {q:"Metrics, logs and traces answer, respectively:",o:["What, why, where","How much / how often; what happened in detail; where time went across services","Only errors","Only performance"],a:1,w:"Use metrics for alerting, logs for detail, traces for latency across hops."},
  {q:"Prometheus collects metrics by:",o:["Agents pushing to it","Pulling (scraping) HTTP /metrics endpoints","Reading log files","SNMP only"],a:1,w:"The Pushgateway exists for short-lived batch jobs."},
  {q:"The RED method for services monitors:",o:["RAM, Errors, Disk","Rate, Errors, Duration","Requests, Events, Downtime","Reads, Executions, Deletes"],a:1,w:"USE (Utilisation, Saturation, Errors) is for resources like CPU and disks."},
  {q:"Why avoid user IDs as Prometheus label values?",o:["Security only","High cardinality: each unique value creates a new time series and explodes memory","They are not strings","Grafana cannot show them"],a:1,w:"Keep labels bounded; put high-cardinality detail in logs or traces."},
  {q:"Good alerts are based on:",o:["Every CPU spike","User-facing symptoms and SLO burn rate","Disk at 50%","Every error log line"],a:1,w:"Page on symptoms; use causes for dashboards and tickets."}],
 projects:[
  {t:"Prometheus + Grafana + node_exporter in Compose",lvl:"m",time:"45 min",goal:"Stand up the classic metrics stack and write your first PromQL queries.",steps:[
   ["prometheus.yml scraping itself and node_exporter.","global: { scrape_interval: 15s }\nscrape_configs:\n  - job_name: node\n    static_configs: [ { targets: ['node:9100'] } ]"],
   ["compose.yaml with prom/prometheus, prom/node-exporter (service name node) and grafana/grafana on ports 9090 and 3000.","docker compose up -d"],
   ["In Prometheus, query CPU busy % and memory available.","100 - avg by (instance) (rate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100\nnode_memory_MemAvailable_bytes / node_memory_MemTotal_bytes"],
   ["In Grafana add the Prometheus data source (http://prometheus:9090) and import the Node Exporter Full dashboard (ID 1860)."]]},
  {t:"Alert rule that actually fires",lvl:"m",time:"40 min",goal:"Write a rule, route it with Alertmanager, and trigger it on purpose.",steps:[
   ["Add rules.yml with a HighCPU alert (for: 2m) and load it via rule_files in prometheus.yml."],
   ["Add Alertmanager to the stack with a webhook receiver (e.g. a requestbin-style local container or Slack webhook)."],
   ["Generate CPU load and watch the alert go pending, then firing.","docker run --rm -it --cpus 2 alpine sh -c 'yes > /dev/null & yes > /dev/null & sleep 240'"],
   ["Add an inhibition or silence and explain when you would use each."]]},
  {t:"Define an SLO and a burn-rate alert",lvl:"a",time:"45 min",goal:"Move from 'CPU high' alerts to user-centred reliability targets.",steps:[
   ["Pick a service with request metrics (or simulate with a counter). Define the SLI: share of requests that are non-5xx and under 300 ms."],
   ["Set the SLO (e.g. 99.5% over 30 days) and compute the error budget in minutes and requests."],
   ["Write recording rules for 5m and 1h error ratios, and a multi-window burn-rate alert (fast burn: 14.4x over 1h and 5m)."],
   ["Document what action the on-call takes when it fires."]]}
 ]},
{id:"cybersecurity",group:"Security",title:"Cybersecurity",blurb:"Fundamentals, network security, cryptography, endpoint and cloud security, threat intel, compliance, and two case studies.",
 include:["cybersecurity-notes/"],practice:[],
 quiz:[
  {q:"The CIA triad stands for:",o:["Control, Integrity, Audit","Confidentiality, Integrity, Availability","Cyber, Intelligence, Access","Certificate, Identity, Authentication"],a:1,w:"Most controls protect one or more of these."},
  {q:"TLS uses asymmetric cryptography mainly to:",o:["Encrypt all traffic","Authenticate the server and agree on symmetric session keys","Compress data","Hash passwords"],a:1,w:"Bulk data uses fast symmetric ciphers like AES-GCM or ChaCha20."},
  {q:"Passwords should be stored as:",o:["AES-encrypted","Salted, slow hashes (bcrypt, scrypt, Argon2)","MD5 hashes","Base64"],a:1,w:"Encryption is reversible; fast hashes are brute-forceable."},
  {q:"Zero trust primarily means:",o:["No firewalls","Never trust based on network location; verify identity, device and context for every request","Trust internal users","Block all traffic"],a:1,w:"Paired with least privilege and assume-breach monitoring."},
  {q:"A SIEM is used to:",o:["Encrypt disks","Collect, correlate and alert on security events from many sources","Patch servers","Scan code"],a:1,w:"Examples: Microsoft Sentinel, Splunk, Elastic Security, Wazuh."}],
 projects:[
  {t:"Harden SSH and audit it",lvl:"b",time:"30 min",goal:"Apply a hardened sshd config on a lab VM and verify with an auditing tool.",steps:[
   ["Use key-only auth: set PasswordAuthentication no, PermitRootLogin no, and an AllowUsers line in /etc/ssh/sshd_config.d/hardening.conf."],
   ["Validate and reload without locking yourself out (keep a second session open).","sudo sshd -t && sudo systemctl reload ssh"],
   ["Audit algorithms with ssh-audit.","pip install ssh-audit && ssh-audit <vm-ip>"],
   ["Remove weak kex/MACs it flags, re-run, and record the before/after."]]},
  {t:"Detect brute-force logins from logs",lvl:"m",time:"45 min",goal:"Build the core of a detection: parse auth logs, threshold, alert, and block with fail2ban.",steps:[
   ["Generate failed logins against your lab VM from another host (wrong user names)."],
   ["Find them in the journal and count by source IP.","journalctl -u ssh --since -1h | grep 'Failed password\\|Invalid user' | grep -oE 'from [0-9.]+' | sort | uniq -c | sort -rn"],
   ["Install fail2ban, enable the sshd jail (maxretry 5, bantime 10m) and watch the ban happen.","sudo fail2ban-client status sshd"],
   ["Write the detection as a rule in plain words (data source, condition, threshold, response) the way a SIEM rule would be specified."]]},
  {t:"Certificate and TLS inspection lab",lvl:"b",time:"30 min",goal:"Read certificates and TLS settings the way auditors do.",steps:[
   ["Inspect a site's chain, expiry and SANs.","openssl s_client -connect github.com:443 -servername github.com -showcerts </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName"],
   ["Check which protocols a server accepts.","for v in tls1_1 tls1_2 tls1_3; do echo -n \"$v: \"; openssl s_client -connect github.com:443 -$v </dev/null >/dev/null 2>&1 && echo yes || echo no; done"],
   ["Write a script that warns when any certificate in a list of hosts expires within 21 days."]]}
 ]},
{id:"web-vapt",group:"Security",title:"Web VAPT",blurb:"Web vulnerability assessment and penetration testing: injection, XSS, auth, misconfigurations, tools and DevSecOps.",
 include:["web-vapt-notes/"],practice:[],
 quiz:[
  {q:"The correct fix for SQL injection is:",o:["Escaping quotes by hand","Parameterised queries / prepared statements","A WAF only","Hiding error messages"],a:1,w:"WAFs and least-privilege DB users are defence in depth, not the fix."},
  {q:"Stored XSS differs from reflected XSS because:",o:["It needs a server","The payload is saved by the app and served to other users later","It only affects admins","It uses SQL"],a:1,w:"Output encoding per context plus Content-Security-Policy are the main defences."},
  {q:"Changing /api/orders/1001 to /api/orders/1002 shows another user's order. This is:",o:["CSRF","IDOR / broken object level authorisation","XSS","SSRF"],a:1,w:"Every object access needs a server-side ownership check."},
  {q:"SameSite=Lax cookies mainly help against:",o:["SQL injection","CSRF","Clickjacking","DoS"],a:1,w:"Anti-CSRF tokens remain the standard for state-changing requests."},
  {q:"You may run active scans against:",o:["Any public website","Only systems you own or have written permission to test","Competitors","Government sites"],a:1,w:"Unauthorised testing is illegal. Use intentionally vulnerable labs."}],
 projects:[
  {t:"OWASP Juice Shop on your laptop",lvl:"m",time:"60 min",goal:"Practise finding real vulnerability classes legally against an intentionally insecure app.",steps:[
   ["Run it locally (it never leaves your machine).","docker run --rm -p 3000:3000 bkimminich/juice-shop"],
   ["Proxy your browser through OWASP ZAP or Burp Community, browse the app, and review the site map."],
   ["Solve five one- and two-star challenges (score board at /#/score-board), covering at least injection, XSS and broken access control."],
   ["For each, write a short finding: title, impact, reproduction steps, fix. This is the format real VAPT reports use."]]},
  {t:"Automated baseline scan in CI",lvl:"m",time:"40 min",goal:"Add a passive DAST scan of a staging site you own to a pipeline.",steps:[
   ["Run the ZAP baseline scan locally against Juice Shop.","docker run --rm --network host ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t http://localhost:3000 -r zap.html"],
   ["Read the report; classify each warning as real, accepted risk, or false positive. Put the decisions in a rules file (-c)."],
   ["Add the scan as a pipeline job against your own staging URL, uploading zap.html as an artifact and failing on new high-risk findings."]]},
  {t:"Find and fix an injection bug in code",lvl:"b",time:"30 min",goal:"See the vulnerable pattern and the fix side by side in a tiny app.",steps:[
   ["Write a Flask route that builds a SQLite query with an f-string from a query parameter, and seed two users."],
   ["Show that a crafted parameter returns all rows (in your local app only)."],
   ["Rewrite it with a parameterised query (cursor.execute('... WHERE name = ?', (name,))) and confirm the same input now returns nothing."],
   ["Add a pytest that sends the crafted input and asserts at most one row comes back; run Bandit or Semgrep and see if it flags the original."]]}
 ]},
{id:"reverse-engineering",group:"Security",title:"Reverse engineering",blurb:"CPU and assembly, file formats and OS internals, tools, dynamic analysis, anti-analysis, and case studies.",
 include:["reverse-engineering-notes/"],practice:[],
 quiz:[
  {q:"Static vs dynamic analysis:",o:["Same","Static examines the binary without running it; dynamic observes it while running","Dynamic reads source","Static uses a debugger"],a:1,w:"Combine both; run unknown samples only in isolated VMs."},
  {q:"On x86-64 Linux (System V ABI), the first integer argument is passed in:",o:["RAX","RDI","RCX","The stack"],a:1,w:"RDI, RSI, RDX, RCX, R8, R9; Windows x64 uses RCX, RDX, R8, R9."},
  {q:"ASLR makes exploitation harder by:",o:["Encrypting memory","Randomising where code, stack and heap are loaded","Blocking syscalls","Signing binaries"],a:1,w:"DEP/NX stops executing data; stack canaries detect overflows."},
  {q:"A packed binary typically shows:",o:["Many readable strings","High entropy sections and few imports","Debug symbols","Larger size than unpacked"],a:1,w:"Tools like Detect It Easy identify common packers."}],
 projects:[
  {t:"Read your own program in Ghidra",lvl:"b",time:"45 min",goal:"Learn the tool on a binary whose source you know.",steps:[
   ["Write a small C program with a function that checks a password and a loop, and compile it without symbols.","gcc -O0 -s -o check check.c"],
   ["Run strings and file on it; note what leaks.","file check && strings check | head -30"],
   ["Import into Ghidra, find main via the entry point, rename functions and variables, and compare the decompiler output with your source."],
   ["Recompile with -O2 and see how the decompiled view changes."]]},
  {t:"Solve a practice crackme",lvl:"m",time:"60 min",goal:"Use static and dynamic techniques on a binary made for legal practice.",steps:[
   ["Download a level-1 crackme from crackmes.one (they are made for this) into an isolated VM."],
   ["Try ltrace/strace to observe library calls and comparisons.","ltrace ./crackme test123"],
   ["Set a breakpoint on the comparison in gdb (or x64dbg on Windows) and inspect registers.","gdb -q ./crackme\n(gdb) break strcmp\n(gdb) run\n(gdb) info registers rdi rsi"],
   ["Write up your method: what gave the answer away and how a developer could have made it harder."]]},
  {t:"See exploit mitigations with checksec",lvl:"m",time:"30 min",goal:"Understand which compiler and OS protections are on, and why they matter.",steps:[
   ["Compile the same program three ways.","gcc -o prot check.c\ngcc -fno-stack-protector -no-pie -z execstack -o weak check.c"],
   ["Compare with checksec (pwntools or the checksec script).","checksec --file=prot; checksec --file=weak"],
   ["Run each a few times under gdb and print the address of main; note how PIE plus ASLR changes it.","cat /proc/sys/kernel/randomize_va_space"],
   ["Write one sentence per mitigation: what attack it blocks."]]}
 ]},
{id:"ai-agents",group:"AI & development",title:"AI coding agents",blurb:"Google Antigravity and Claude Code: safe setup, permissions, sandboxing, rules, skills, hooks and MCP.",
 include:["ai-coding-agents/"],practice:[],
 quiz:[
  {q:"Where does Claude Code read project-specific instructions from?",o:["README.md","CLAUDE.md in the repo (and user-level memory files)","package.json","A .env file"],a:1,w:"Keep it short: build/test commands, conventions, things never to touch."},
  {q:"The safest default for an agent working in a repo with production credentials nearby:",o:["Allow all commands","Least-privilege permissions: allowlist safe commands, deny reading secrets, require approval for the rest","Run as root","Disable logging"],a:1,w:"Also run in a container or sandbox and never give it long-lived cloud keys."},
  {q:"A PreToolUse hook that exits with code 2 in Claude Code:",o:["Logs a warning only","Blocks the tool call and feeds the message back to the agent","Restarts the session","Is ignored"],a:1,w:"Useful for guardrails like blocking destructive commands."},
  {q:"MCP (Model Context Protocol) servers give an agent:",o:["More GPU","Extra tools and data sources through a standard interface","A new model","Faster typing"],a:1,w:"Each server you add is code with access to something; review and scope them."}],
 projects:[
  {t:"Set up a safe agent workspace",lvl:"b",time:"30 min",goal:"Configure project instructions and a permission allowlist before letting an agent edit code.",steps:[
   ["In a scratch repo, create CLAUDE.md with the build and test commands, code style, and a 'never edit' list."],
   ["Create .claude/settings.json with an allowlist and denials.","{\n  \"permissions\": {\n    \"allow\": [\"Bash(npm run test:*)\", \"Bash(npm run lint)\"],\n    \"deny\": [\"Read(./.env)\", \"Read(./secrets/**)\", \"Bash(curl:*)\"]\n  }\n}"],
   ["Ask the agent to fix a failing test and observe which actions prompt for approval."],
   ["Try asking it to read .env and confirm it is refused."]]},
  {t:"Write a guardrail hook",lvl:"m",time:"40 min",goal:"Block destructive shell commands automatically and auto-format edited files.",steps:[
   ["Add a PreToolUse hook for Bash that runs a script.","\"hooks\": {\n  \"PreToolUse\": [\n    { \"matcher\": \"Bash\", \"hooks\": [ { \"type\": \"command\", \"command\": \".claude/hooks/guard.sh\" } ] }\n  ]\n}"],
   ["guard.sh reads the JSON event on stdin, and exits 2 with a message on stderr if the command matches rm -rf, terraform destroy or git push --force.","#!/usr/bin/env bash\ncmd=$(jq -r '.tool_input.command')\nif echo \"$cmd\" | grep -Eq 'rm -rf|terraform destroy|push --force'; then\n  echo \"Blocked by policy: $cmd\" >&2; exit 2\nfi"],
   ["Add a PostToolUse hook on Edit|Write that runs your formatter."],
   ["Ask the agent to 'clean up the build folder with rm -rf' and confirm the block message comes back."]]},
  {t:"Same task, two agents",lvl:"b",time:"45 min",goal:"Compare Antigravity and Claude Code on one realistic DevOps task.",steps:[
   ["Pick a task: 'add a GitHub Actions workflow that lints and tests this repo, with caching'."],
   ["Run it in each tool from a clean branch with the same instructions."],
   ["Compare: steps taken, permission prompts, correctness of the YAML, and how much you had to correct. Keep the notes in the repo."]]}
 ]},
{id:"ai-ml",group:"AI & development",title:"AI & machine learning",blurb:"From classical ML through neural networks and transformers to LLMs, fine-tuning, RAG, agents, MLOps and AI safety.",
 include:["ai-ml-notes/"],practice:[],
 quiz:[
  {q:"Training accuracy 99%, validation accuracy 70%. The model is:",o:["Underfitting","Overfitting","Perfect","Data-starved only"],a:1,w:"Remedies: more data, regularisation, simpler model, early stopping."},
  {q:"Why keep a separate test set that you never tune on?",o:["Speed","To get an unbiased estimate of real-world performance","It is required by law","To store labels"],a:1,w:"Tuning on the validation set leaks information; the test set is touched once."},
  {q:"An embedding is:",o:["A compressed model file","A dense vector that represents meaning, so similar items are close together","A database","A tokenizer"],a:1,w:"Used for semantic search, clustering and RAG retrieval."},
  {q:"Quantising a model to 4-bit mainly:",o:["Improves accuracy","Reduces memory and speeds inference with a small quality cost","Adds training data","Encrypts weights"],a:1,w:"That is how large models run on laptops (e.g. GGUF with Ollama/llama.cpp)."},
  {q:"In RAG, chunk size affects:",o:["Nothing","Retrieval precision and how much context fits in the prompt","Model weights","Training time"],a:1,w:"Too big dilutes relevance; too small loses context. Overlap helps."}],
 projects:[
  {t:"Train and evaluate a classic classifier",lvl:"b",time:"40 min",goal:"Go through the full supervised loop with scikit-learn and read the metrics honestly.",steps:[
   ["Train a model on a built-in dataset.","pip install scikit-learn\npython3 - <<'PY'\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.ensemble import RandomForestClassifier\nfrom sklearn.metrics import classification_report\nX,y=load_breast_cancer(return_X_y=True)\nXtr,Xte,ytr,yte=train_test_split(X,y,test_size=0.2,random_state=42,stratify=y)\nm=RandomForestClassifier(random_state=42).fit(Xtr,ytr)\nprint(classification_report(yte,m.predict(Xte)))\nPY"],
   ["Explain precision vs recall for this medical case and which matters more."],
   ["Try a deliberately overfit model (a deep DecisionTree) and compare train vs test scores."]]},
  {t:"Local RAG over these notes with Ollama",lvl:"m",time:"60 min",goal:"Answer questions from your own notes with a local model and embeddings, no cloud needed.",steps:[
   ["Install Ollama and pull a small chat model and an embedding model.","ollama pull llama3.2\nollama pull nomic-embed-text"],
   ["Split a few markdown notes into chunks by heading and embed them through the local API; keep vectors in a Python list or SQLite.","curl -s localhost:11434/api/embed -d '{\"model\":\"nomic-embed-text\",\"input\":\"What is a /26?\"}' | head -c 200"],
   ["For a question: embed it, take the top 3 chunks by cosine similarity, and send them with the question to /api/chat with an instruction to answer only from the context."],
   ["Test with three questions from the notes and one that is not covered; check the model admits it does not know."]]},
  {t:"Serve a model behind an API in a container",lvl:"m",time:"45 min",goal:"Package the classifier from project 1 as a production-style service.",steps:[
   ["Save the trained model with joblib and write a FastAPI app with POST /predict and GET /health."],
   ["Containerise it (slim base, non-root) and run it.","docker build -t model-api . && docker run -p 8000:8000 model-api\ncurl -s localhost:8000/health"],
   ["Log each prediction with input feature summary and latency; add a version field to responses. That is the seed of MLOps monitoring."]]}
 ]},
{id:"webdev",group:"AI & development",title:"Web development",blurb:"Internet fundamentals, CSS, TypeScript, the React ecosystem, testing and web security.",
 include:["webdev-notes/"],practice:[],
 quiz:[
  {q:"Which HTTP methods are idempotent?",o:["POST and PATCH","GET, PUT and DELETE","Only GET","All of them"],a:1,w:"Repeating them has the same effect, which matters for retries."},
  {q:"A browser blocks a fetch to another origin with a CORS error. The fix lives in:",o:["The browser","The API server's response headers (Access-Control-Allow-Origin etc.)","DNS","The HTML"],a:1,w:"CORS is enforced by browsers based on what the server allows; curl ignores it."},
  {q:"React's rules of hooks require that hooks:",o:["Are called in loops","Are called at the top level of components or custom hooks, in the same order every render","Are async","Return JSX"],a:1,w:"Conditional hooks break React's state bookkeeping."},
  {q:"In TypeScript, 'unknown' differs from 'any' because:",o:["It is faster","You must narrow it before using it","It allows everything","It is only for errors"],a:1,w:"Prefer unknown for untrusted input such as JSON.parse results."}],
 projects:[
  {t:"React + TypeScript app served by nginx in a container",lvl:"b",time:"45 min",goal:"Build a small SPA and ship it the way DevOps teams do.",steps:[
   ["Scaffold and run.","npm create vite@latest web -- --template react-ts\ncd web && npm install && npm run dev"],
   ["Build a page that fetches JSON from a public API and renders a list with loading and error states."],
   ["Multi-stage Dockerfile: node to build, nginx to serve dist/, with try_files $uri /index.html for client-side routes."],
   ["Run it and test a deep link refresh works.","docker build -t web . && docker run -p 8080:80 web"]]},
  {t:"Unit and end-to-end tests in CI",lvl:"m",time:"45 min",goal:"Add Vitest and Playwright tests and run both in GitHub Actions.",steps:[
   ["Add Vitest and a component test for the list rendering.","npm i -D vitest @testing-library/react jsdom"],
   ["Add Playwright and one test that loads the page and checks the heading.","npm init playwright@latest"],
   ["Workflow: install, unit tests, build, install browsers (npx playwright install --with-deps), e2e tests, upload the Playwright report on failure."]]}
 ]},
{id:"web3",group:"AI & development",title:"Web3 & blockchain",blurb:"Blockchain fundamentals, consensus, Ethereum, Solidity, tokens, DeFi, wallets, security, L2s, DAOs, infrastructure and dApps.",
 include:["web3-blockchain-notes/"],practice:[],
 quiz:[
  {q:"In Ethereum proof of stake, blocks are proposed by:",o:["Miners solving puzzles","Validators who staked ETH, chosen pseudo-randomly","The Ethereum Foundation","Exchanges"],a:1,w:"Ethereum moved from proof of work to proof of stake in 2022 (the Merge)."},
  {q:"Gas fees pay for:",o:["Storage on your laptop","Computation and storage executed by the network for your transaction","Wallet software","Exchange listing"],a:1,w:"Since EIP-1559, a base fee is burned and a priority tip goes to the validator."},
  {q:"A reentrancy bug happens when:",o:["A contract is too large","An external call lets the callee call back before state is updated","Gas runs out","Keys are leaked"],a:1,w:"Fix with checks-effects-interactions and reentrancy guards."},
  {q:"Optimistic rollups differ from ZK rollups in that they:",o:["Use no Layer 1","Assume transactions are valid and allow fraud proofs during a challenge window","Are slower to verify","Cannot run smart contracts"],a:1,w:"ZK rollups post validity proofs, so withdrawals do not wait for a challenge period."}],
 projects:[
  {t:"Deploy and test a contract on a local chain",lvl:"m",time:"60 min",goal:"Use Foundry to write, test and deploy a simple contract without touching real money.",steps:[
   ["Install Foundry and create a project.","curl -L https://foundry.paradigm.xyz | bash && foundryup\nforge init counter-lab && cd counter-lab && forge test"],
   ["Start a local chain and deploy the Counter contract with a funded test key printed by anvil.","anvil\nforge create src/Counter.sol:Counter --rpc-url http://127.0.0.1:8545 --private-key <anvil-key> --broadcast"],
   ["Call it with cast and read the result.","cast send <addr> 'increment()' --rpc-url http://127.0.0.1:8545 --private-key <anvil-key>\ncast call <addr> 'number()(uint256)' --rpc-url http://127.0.0.1:8545"]]},
  {t:"Reproduce and fix a reentrancy bug in tests",lvl:"m",time:"60 min",goal:"See the classic vulnerability in a Foundry test, then fix it.",steps:[
   ["Write a Vault contract whose withdraw() sends ETH before zeroing the balance."],
   ["Write an Attacker contract whose receive() calls withdraw() again, and a forge test showing it drains more than it deposited."],
   ["Fix with checks-effects-interactions (update balance first) or OpenZeppelin ReentrancyGuard; the test should now fail to drain."],
   ["Run Slither on both versions and compare findings.","pip install slither-analyzer && slither ."]]}
 ]},
{id:"reference",group:"Reference",title:"Glossaries & references",blurb:"DevOps glossary in three levels, IT tools and websites, best practices, toolkit, KT checklist and project practices.",
 include:["devops-glossary/","it-tools-and-websites/","best_practices_all_topics.md","best-practices-devops-cloud.md","devops_toolkit.md","quick-reference/","README.md"],practice:[],
 quiz:[
  {q:"MTTR measures:",o:["Mean time to restore service after an incident","Monthly traffic","Mean time to release","Memory usage"],a:0,w:"One of the four DORA metrics with deployment frequency, lead time and change failure rate."},
  {q:"Immutable infrastructure means:",o:["Servers never change after creation; you replace them with new versions","Servers cannot be deleted","Configs are encrypted","Only read-only disks"],a:0,w:"Reduces drift and makes rollbacks a redeploy."},
  {q:"A good knowledge-transfer (KT) handover always includes:",o:["Only the code","Architecture, access, runbooks, known issues, contacts and how to deploy and roll back","A slide deck","Passwords in email"],a:1,w:"Use the KT checklist note as a template."}],
 projects:[
  {t:"Write a KT document for a service you know",lvl:"b",time:"45 min",goal:"Practise the handover document every project needs, using the KT checklist note.",steps:[
   ["Open quick-reference/kt_checklist.md and copy its headings into a new document."],
   ["Fill it for a real or lab service: architecture diagram, environments, access, CI/CD, monitoring, runbooks, known issues, contacts."],
   ["Ask a teammate to deploy and roll back using only your document; fix every gap they hit."]]},
  {t:"Build your personal one-page cheat sheet",lvl:"b",time:"30 min",goal:"Condense the glossary into the 40 terms you most need, in your own words.",steps:[
   ["Go through the beginner and intermediate glossary pages; mark terms you could not explain to someone else."],
   ["Write a one-line definition and one example per term, without looking."],
   ["Check against the notes, fix mistakes, and keep it next to your desk until interviews."]]}
 ]},
{id:"interview",group:"Reference",title:"Interview prep",blurb:"The 1st review handbook: Linux internals, shell, processes, networking, Nginx, Windows Server and scenario Q&A.",
 include:["first_review/"],practice:[],
 quiz:[
  {q:"What happens when you type a URL and press Enter? The first network step is usually:",o:["TCP connect","DNS resolution of the host name","TLS handshake","HTTP GET"],a:1,w:"Then TCP (or QUIC), TLS, HTTP request, server processing, response, rendering."},
  {q:"A process ignores SIGTERM. Which signal cannot be caught?",o:["SIGHUP","SIGKILL","SIGINT","SIGUSR1"],a:1,w:"SIGKILL (9) and SIGSTOP cannot be handled; prefer SIGTERM first so apps can clean up."},
  {q:"The difference between a hard link and a symbolic link:",o:["None","A hard link is another name for the same inode; a symlink is a file pointing to a path","Symlinks cannot cross filesystems","Hard links work on directories"],a:1,w:"Hard links cannot span filesystems; symlinks can dangle."}],
 projects:[
  {t:"Mock interview drill: explain out loud",lvl:"b",time:"30 min",goal:"Practise the answers interviewers always ask, recording yourself.",steps:[
   ["Pick 5 questions from the scenario FAQ section of the review handbook."],
   ["Answer each out loud in 2 minutes while recording; include one real example from your work or labs."],
   ["Replay, note filler and gaps, check against the notes, and re-record the weakest one."]]},
  {t:"Troubleshooting drill with a partner",lvl:"m",time:"45 min",goal:"Practise structured troubleshooting under time pressure.",steps:[
   ["A partner breaks something in a lab VM without telling you (stopped service, full disk, wrong DNS, firewall rule, bad nginx config)."],
   ["You have 15 minutes: narrate each command and what you expect to see before running it."],
   ["Afterwards write a 5-line incident note: symptom, cause, detection, fix, prevention. Swap roles."]]}
 ]},
{id:"tasks",group:"Practice",title:"Tasks (L1–L3)",blurb:"Level 1/2/3 task sheets for Linux, Git, Networking, Nginx, Apache, Windows Server and Cloud. Tick each sheet when you finish it.",
 include:["tasks/"],practice:[],quiz:[],projects:[]},
{id:"labs",group:"Practice",title:"Labs",blurb:"Disaster-recovery labs and server, networking, cloud and Bicep practice labs.",
 include:["labs/","azure labs/"],practice:[],quiz:[],projects:[]},
{id:"edge-cases",group:"Practice",title:"Edge cases",blurb:"110 production edge cases each for Linux, Git, Networking, Nginx, Apache and Cloud.",
 include:["edge_cases/"],practice:[],quiz:[],projects:[]}
];
