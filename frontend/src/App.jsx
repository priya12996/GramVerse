import { AuthProvider } from "./context/AuthContext";
import AppRoutes from "./routes/AppRoutes";
import Header from "./assets/components/Header";

function App() {
  return (
    <AuthProvider>
      {/* Shared header har page par — pages ko apna navbar nahi banana */}
      <Header />
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
