import logo from '../assets/PinSoul AMS logo.png'

export default function AppHeader({ title, onBack }) {
  return (
    <header className="ams-app-header">
      <button type="button" className="ams-brand" onClick={onBack} aria-label="Go to PinSoul AMS home">
        <img src={logo} alt="" className="ams-brand-logo" />
        <span className="ams-brand-name">PinSoul AMS</span>
      </button>
      {title && <span className="ams-page-title">{title}</span>}
      {onBack && (
        <button type="button" className="btn btn-outline ams-back-button" onClick={onBack}>
          Back
        </button>
      )}
    </header>
  )
}
