"""hare-art.py: the hare of the meadows, a pixel to a pixel of the grid (the poses are SpriteCook's, scripts/art/siege/hare; every pixel
is set by hand here). Frames: sits, ears back, nibbles, crouches, pushes off, flies, comes down, lands. Writes assets/camp/hare.png."""
import sys
from PIL import Image
W, H = 20, 16
# d outline, w fur, l light, s shade, p the inside of the ear, k the eye, n the nose, t the tail
POSES = ["""
.........d..d.
........dwddwd
........dpwdwd
........dpwdwd
........dpwdsd
.........dwwwd
........dwwwwwd
........dwwkwwn
......dddwwwwwd
....ddwwwwllld
...dwwwwwwlld.
.ddwwwwswwlwd.
dttwwwswwswsd.
dttwwwswwswsd.
.ddwlllsdwlld.
...ddddd.ddd..
""", """
..............
.......dd.....
......dwwdd...
......dppwwd..
.......ddpwwdd
.........dwwwwd
........dwwkwwn
........dwwwwwd
......dddwwwdd
....ddwwwwlld.
...dwwwwwwlld.
.ddwwwwswwlwd.
dttwwwswwswsd.
dttwwwswwswsd.
.ddwlllsdwlld.
...ddddd.ddd..
""", """
...............
...............
...............
...............
...............
..........d.d..
.........dwdwd.
.....ddd.dpdwd.
...ddwwwddpdwd.
..dwwwwwwwwwwwd
.dwwwwwwwwwwwwd
ddwwwwswwswwkwd
ttwwwswwwswwwwn
ttwwwswwwsswwld
.dwlllswwllsdd.
..ddddddddddd..
""", """
................
................
................
................
................
.........ddd....
........dwwwdd..
....ddddddppwwd.
...dwwwwwwdddwwd
..dwwwwwwwwwwwwd
.dwwwwswwwswwkwn
ttwwwwwswwwswwwd
ttwwwwwswwwwsdd.
.dwwwwswwswlld..
..dwlllsdwlld...
...ddddd.ddd....
""", """
................
.........dd.dd..
........dwwdwwd.
.........dpwdwd.
.........dpwdsd.
..........dwwwwd
.......ddddwwkwn
.....ddwwwwwwwwd
...ddwwwwwwwlld.
.ttwwwwwwwwwld..
.ttwwwswwwwlwd..
..dwwwswwlsdwsd.
..dwwswllddd.dd.
.dwwsddd........
.dwsd...........
..dd............
""", """
...................
...................
.........dd........
........dwwddd.....
.........dpwwwdd...
..........ddppwwdd.
...........dddwwwwd
.tt..dddddddwwwwkwn
.ttddwwwwwwwwwwwwwd
..dwwwwwwwwwwwwlld.
.dwwwwswwwwwwlldwsd
dwwwsswllllllddddld
dwsddddddddddd...d.
.dd................
...................
...................
""", """
.................
..........d..d...
.........dwddwd..
.tt......dpwdwd..
.ttdddd...dpwdsd.
..dwwwwddd.dwwwd.
..dwwwwwwwddwwwwd
.dwwswwwwwwwwwkwn
.dwwswwwwwwwwwwwd
.dwsddllwwwwwlld.
.dsd..ddllwwwwd..
..d.....ddlwwwsd.
..........ddlwdsd
............dwdd.
.............dld.
..............d..
""", """
................
................
..........d..d..
.........dwddwd.
.........dpwdwd.
.........dpwdsd.
....dddd..dwwwd.
...dwwwwdddwwwwd
..dwwwwwwwwwwkwn
.ttwwwwwwwwwwwwd
.ttwwwswwwwwlld.
..dwwwwswwwwld..
...dwwlwswwwwd..
...ddwlldswswsd.
.....dwlddwldld.
......ddd.dd.d..
"""]
COAT = dict(d="#402a20", w="#faf1dc", l="#fffdf6", s="#d9bf94", p="#e59a94", k="#1d1417", n="#c9736f", t="#ffffff")
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
def sheet():
    out = Image.new("RGBA", (W * len(POSES), H))
    for n, pose in enumerate(POSES):
        lines = pose.strip("\n").split("\n"); assert len(lines) == H, (n, len(lines))
        wide = max(map(len, lines)); left = (W - wide) // 2
        for y, line in enumerate(lines):
            for x, c in enumerate(line):
                if c != ".": out.putpixel((n * W + left + x, y), rgb(COAT[c]))
        # the tail is outlined too, or it is lost against a pale sky
        for y, line in enumerate(lines):
            for x, c in enumerate(line):
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if c == "t" else ():
                    at = (left + x + dx, y + dy)
                    if 0 <= at[0] < W and at[1] < H and not out.getpixel((n * W + at[0], at[1]))[3]: out.putpixel((n * W + at[0], at[1]), rgb(COAT["d"]))
    return out
if __name__ == "__main__":
    sheet().save(sys.argv[1] if len(sys.argv) > 1 else "assets/camp/hare.png")
