param([ValidateSet('build','test','server','create','list','produce','consume')][string]$Action='test', [Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if ($Action -in @('build','test')) { & mvn clean verify; exit $LASTEXITCODE }
$classpath = @('protocol','storage','network','broker','client') | ForEach-Object { "titan-$_/target/classes" }
$main = if ($Action -eq 'server') { 'io.titanstream.Broker' } else { 'io.titanstream.TitanClient' }
if ($Action -eq 'server') { & java -cp ($classpath -join ';') $main @Arguments } else { & java -cp ($classpath -join ';') $main $Action @Arguments }
exit $LASTEXITCODE
