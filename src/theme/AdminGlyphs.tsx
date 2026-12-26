import { HugeiconsIcon, type HugeiconsIconProps } from '@hugeicons/react'
import { AppIcons, type IconName } from './icons'

// The Studio previously used Phosphor. Keep its call sites simple while
// rendering the same Hugeicons Stroke Rounded set as the Admin shell.
type Props = Omit<HugeiconsIconProps, 'icon' | 'strokeWidth'> & { weight?: string }
function makeGlyph(icon: IconName) {
  return function AdminGlyph({weight: _legacyWeight, size = 20, ...props}: Props) {
    return <HugeiconsIcon {...props} icon={AppIcons[icon]} size={size} strokeWidth={1.8} />
  }
}
export const ArrowCounterClockwise = makeGlyph('glyphArrowCounterClockwise')
export const ArrowLeft = makeGlyph('glyphArrowLeft')
export const ArrowRight = makeGlyph('glyphArrowRight')
export const ArrowUp = makeGlyph('glyphArrowUp')
export const ArrowUpRight = makeGlyph('glyphArrowUpRight')
export const ArrowsClockwise = makeGlyph('glyphArrowsClockwise')
export const Barbell = makeGlyph('glyphBarbell')
export const BookmarkSimple = makeGlyph('glyphBookmarkSimple')
export const Camera = makeGlyph('glyphCamera')
export const CaretDown = makeGlyph('glyphCaretDown')
export const Check = makeGlyph('glyphCheck')
export const CheckCircle = makeGlyph('glyphCheckCircle')
export const ClockCounterClockwise = makeGlyph('glyphClockCounterClockwise')
export const CloudArrowUp = makeGlyph('glyphCloudArrowUp')
export const CookingPot = makeGlyph('glyphCookingPot')
export const DotsThree = makeGlyph('glyphDotsThree')
export const DownloadSimple = makeGlyph('glyphDownloadSimple')
export const Eye = makeGlyph('glyphEye')
export const EyeSlash = makeGlyph('glyphEyeSlash')
export const FileCsv = makeGlyph('glyphFileCsv')
export const FilePdf = makeGlyph('glyphFilePdf')
export const FileZip = makeGlyph('glyphFileZip')
export const Fire = makeGlyph('glyphFire')
export const Image = makeGlyph('glyphImage')
export const Info = makeGlyph('glyphInfo')
export const Key = makeGlyph('glyphKey')
export const MagicWand = makeGlyph('glyphMagicWand')
export const MagnifyingGlass = makeGlyph('glyphMagnifyingGlass')
export const PencilSimple = makeGlyph('glyphPencilSimple')
export const Play = makeGlyph('glyphPlay')
export const Plus = makeGlyph('glyphPlus')
export const SlidersHorizontal = makeGlyph('glyphSlidersHorizontal')
export const Sparkle = makeGlyph('glyphSparkle')
export const SquaresFour = makeGlyph('glyphSquaresFour')
export const Storefront = makeGlyph('glyphStorefront')
export const Table = makeGlyph('glyphTable')
export const Trash = makeGlyph('glyphTrash')
export const UploadSimple = makeGlyph('glyphUploadSimple')
export const Warning = makeGlyph('glyphWarning')
export const WarningCircle = makeGlyph('glyphWarningCircle')
export const X = makeGlyph('glyphX')
export const AlertTriangle = makeGlyph('glyphAlertTriangle')
export const Bug = makeGlyph('glyphBug')
export const CheckCircle2 = makeGlyph('glyphCheckCircle2')
export const LifeBuoy = makeGlyph('glyphLifeBuoy')
