param([string]$Target = 'dijax@192.168.0.100')

$ErrorActionPreference = 'Stop'
$directory = "acrho-install-$([guid]::NewGuid().ToString('N'))"
ssh $Target "mkdir -m 700 $directory"
if ($LASTEXITCODE) { throw 'Connexion SSH impossible.' }
scp "$PSScriptRoot/update.py" "$PSScriptRoot/install.sh" "$PSScriptRoot/acrho-front.service" "$PSScriptRoot/acrho-front.timer" "${Target}:$directory/"
if ($LASTEXITCODE) { throw 'Échec du transfert des fichiers.' }
ssh -t $Target "cd $directory && bash install.sh"
if ($LASTEXITCODE) { throw 'Installation interrompue. Vérifiez la sortie SSH.' }
