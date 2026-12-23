$remote = @'
PM2=/www/server/nodejs/v20.20.2/lib/node_modules/pm2/bin/pm2
$PM2 list
echo '=== app details ==='
$PM2 jlist | node -e "let d='';process.stdin.on('data',x=>d+=x).on('end',()=>{const a=JSON.parse(d);for(const x of a){console.log(JSON.stringify({name:x.name,pid:x.pid,status:x.pm2_env.status,cwd:x.pm2_env.cwd,script:x.pm2_env.script,port:x.pm2_env.PORT}))}})"
echo '=== nginx conf ==='
sed -n '1,120p' /www/server/panel/vhost/nginx/node_ai-weilai-wang.conf
'@
ssh -o BatchMode=yes -o ConnectTimeout=8 trae-server $remote
