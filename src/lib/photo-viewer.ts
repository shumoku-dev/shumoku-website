import { getContext, setContext } from 'svelte'

/**
 * Lets a page show its photos in place. A page that has a viewer provides it here; `Photo` asks for
 * it, and where there is none a photo stays a plain link to its file.
 */
type ViewPhoto = (photo: { src: string; alt: string }) => void

const key = Symbol('photo viewer')

export const providePhotoViewer = (view: ViewPhoto) => setContext(key, view)

export const photoViewer = () => getContext<ViewPhoto | undefined>(key)
