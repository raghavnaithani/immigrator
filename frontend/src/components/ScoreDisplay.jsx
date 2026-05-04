import { Shield, DollarSign, Activity, Heart } from 'lucide-react';
import clsx from 'clsx';

export default function ScoreDisplay({ score, category, value }) {
  let Icon = Activity;
  let colorClass = 'text-gray-400';
  let bgClass = 'bg-gray-400/10';
  let barColor = 'bg-gray-400';

  // Customize based on category
  if (category === 'safety') {
    Icon = Shield;
    colorClass = 'text-green-400';
    bgClass = 'bg-green-400/10';
    barColor = 'bg-green-400';
  } else if (category === 'cost') {
    Icon = DollarSign;
    colorClass = 'text-yellow-400';
    bgClass = 'bg-yellow-400/10';
    barColor = 'bg-yellow-400';
  } else if (category === 'infrastructure') {
    Icon = Activity;
    colorClass = 'text-blue-400';
    bgClass = 'bg-blue-400/10';
    barColor = 'bg-blue-400';
  } else if (category === 'sentiment') {
    Icon = Heart;
    colorClass = 'text-pink-400';
    bgClass = 'bg-pink-400/10';
    barColor = 'bg-pink-400';
  }

  // Value must be 0-10
  const percentage = Math.min(Math.max((value / 10) * 100, 0), 100);

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center">
          <div className={clsx('p-2 rounded-lg mr-3', bgClass)}>
            <Icon className={clsx('w-5 h-5', colorClass)} />
          </div>
          <span className="font-medium capitalize">{category}</span>
        </div>
        <span className="font-bold text-lg">{value.toFixed(1)}/10</span>
      </div>
      <div className="h-2 w-full bg-gray-700 rounded-full overflow-hidden">
        <div 
          className={clsx('h-full rounded-full transition-all duration-1000 ease-out', barColor)}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
