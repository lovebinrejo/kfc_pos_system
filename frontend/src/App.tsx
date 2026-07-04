import { useEffect, useState } from 'react';
import { AppRoutes } from './app/routes';
import { refreshAccessToken } from './lib/apiClient';

function App() {
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    refreshAccessToken().finally(() => setBooting(false));
  }, []);

  if (booting) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background text-muted-foreground">
        Loading...
      </div>
    );
  }

  return <AppRoutes />;
}

export default App;
