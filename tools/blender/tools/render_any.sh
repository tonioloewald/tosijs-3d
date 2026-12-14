#!/bin/bash
# render_any.sh <scratch> <name> <version>: render every clip over the checkered floor, concat
S=$1; N=$2; V=$3; B=/Applications/Blender.app/Contents/MacOS/Blender
D=$S/video-$N-$V; mkdir -p $D && rm -f $D/*
$B -b $S/$N-baked-$V.blend --python $S/video2.py -- $S/$N-baked-$V.blend $D 2>&1 | grep -E '^RENDERED|Error|Traceback|line [0-9]'
cd $D && : > list.txt; for c in walk trot run sneak idle idle_look sit attack take_hit die lie_down sleep get_up; do ls ${c}_0001.png >/dev/null 2>&1 || continue; ffmpeg -y -loglevel error -framerate 30 -i ${c}_%04d.png -c:v libx264 -pix_fmt yuv420p $c.mp4; echo "file '$c.mp4'" >> list.txt; done
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy $N-clips-$V.mp4 && echo "VIDEO $D/$N-clips-$V.mp4"
