import React from 'react';
import './../../css/loader.css';

interface LoaderProps {
  label?: string;
}

const Loader = ({ label }: LoaderProps) => {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="custom-loader" role="status" aria-label="Loading" />
      {label && <p className="text-sm font-medium text-muted-ink">{label}</p>}
    </div>
  );
};

export default Loader;
