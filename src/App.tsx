import VideoPlayer from './components/VideoPlayer'

function App() {
  return (
    <div
      style={{
        maxWidth: 720,
        margin: '48px auto',
        padding: '0 16px',
      }}
    >
      <h1
        style={{
          fontSize: 22,
          fontWeight: 600,
          marginBottom: 20,
          color: '#e2e8f0',
          letterSpacing: '-0.01em',
        }}
      >
        Custom YouTube Player
      </h1>
      <VideoPlayer videoId="dQw4w9WgXcQ" />
    </div>
  )
}

export default App
