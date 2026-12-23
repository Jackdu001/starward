#!/usr/bin/env bash
# Joins the full-quality pictures (out/final) and the cut music into the finished film. Use: bash tools/join.sh [out/starward.mp4]
cd "$(dirname "$0")/.." || exit 1
out=${1:-out/starward.mp4}; pic=(-framerate 60 -start_number 0 -i out/final/f%05d.png); log=out/x264-pass
v=(-frames:v 5820 -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v libx264 -preset slow -profile:v high -b:v 7500k -maxrate 14000k -bufsize 20000k -x264-params "aq-mode=3:deblock=-1,-1:keyint=120" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)
ffmpeg -nostdin -v error -y "${pic[@]}" "${v[@]}" -pass 1 -passlogfile "$log" -an -f null - || exit 1
ffmpeg -nostdin -v error -y "${pic[@]}" -i out/music/age-of-wonder-97.wav "${v[@]}" -pass 2 -passlogfile "$log" -map 0:v -map 1:a -c:a aac -b:a 256k -t 97 -movflags +faststart -metadata title="Starward" -metadata comment="Music: 'Age of Wonder' by Scott Buckley, released under CC-BY 4.0. www.scottbuckley.com.au (shortened)" "$out" || exit 1
rm -f "$log"*; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,bit_rate -show_entries format=size,duration -of compact=nk=0 "$out"
