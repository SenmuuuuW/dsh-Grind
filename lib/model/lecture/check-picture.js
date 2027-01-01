export function pictureMark({ target, area }, { pick }, seenPick) {
    if (!area)
        return [`"${target}" is a picture, so there are no words to circle: give the place as "area" (left, top, width and height in percent of the picture) and name the thing in "snippet"`];
    return seenPick && !seenPick(pick) ? [`you have not seen "${target}", so its parts cannot be marked; leave the mark out and say in words where to look`] : [];
}
//# sourceMappingURL=check-picture.js.map