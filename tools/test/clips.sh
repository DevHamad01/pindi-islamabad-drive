# clips.sh out variant : every clip from the side-front
v=$2; A=""; for c in walk:0 walk:.25 walk:.5 run:.1 run:.4 talk:2 talk:5 listen:3 phone:3 text:3 wait:3 look:2 ride:0 pillion:0 drive:0 fall:.3 fall:1.5; do k=${c%%:*}; t=${c##*:}; y=0; case $k in ride|pillion|drive) y=.8;; esac; A="$A${A:+@@}T.shot([{v:$v,yaw:.9,y:$y,clip:'$k',t:$t}],[0,1.35,2.9],[0,.9,0],42)"; done
node tools/test/ppl.mjs $1 "$A" 420 600 9
