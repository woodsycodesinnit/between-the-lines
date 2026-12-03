import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { createAppDependencies } from './src/composition/createAppDependencies';
import { GameweekRecommendationsScreen } from './src/presentation/screens/GameweekRecommendationsScreen';

const dependencies = createAppDependencies();

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/gameweek" replace />} />
        <Route path="/gameweek" element={<GameweekRecommendationsScreen dependencies={dependencies} />} />
        <Route path="*" element={<Navigate to="/gameweek" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
