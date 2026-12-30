# pv.sh out clip t  v...  : full bodies on the top row, faces below
out=$1; clip=$2; t=$3; shift 3; A=""; B=""; for v in "$@"; do A="$A${A:+@@}T.shot([{v:$v,yaw:.35,clip:'$clip',t:$t}],[0,1.35,2.6],[0,.9,0],42)"; B="$B@@T.shot([{v:$v,yaw:.4,clip:'$clip',t:$t}],[0,1.66,1.15],[0,1.56,0],30)"; done
node tools/test/ppl.mjs $out "$A$B" 500 800 $#
