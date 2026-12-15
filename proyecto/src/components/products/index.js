import Laptop from './Laptop.jsx'
import Phone from './Phone.jsx'
import Headphones from './Headphones.jsx'
import Tablet from './Tablet.jsx'
import Camera from './Camera.jsx'
import Smartwatch from './Smartwatch.jsx'

/** Relación entre el `type` de un producto y su componente 3D. */
export const PRODUCT_COMPONENTS = {
  laptop: Laptop,
  phone: Phone,
  headphones: Headphones,
  tablet: Tablet,
  camera: Camera,
  smartwatch: Smartwatch,
}
