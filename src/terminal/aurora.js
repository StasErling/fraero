// Aurora, Microsoft Windows Vista. Offline JPEG from
// https://getwallpapers.com/wallpaper/full/c/4/5/1441800-windows-vista-aurora-wallpaper-1920x1440-for-meizu.jpg
import wallpaper from './aurora.jpg' with {type:'bytes'}

// Each image is bundled into the offline HTML and shared for the page lifetime.
export const jpeg=bytes=>URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}))
export default jpeg(wallpaper)
