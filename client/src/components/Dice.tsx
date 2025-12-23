import React from 'react';

interface DiceProps {
    value: number;
    rolling: boolean;
    onClick: () => void;
    disabled: boolean;
}

const Dice: React.FC<DiceProps> = ({ value, rolling, onClick, disabled }) => {
    // Rotation logic
    // 1: rotateY(0deg) split into x/y
    const getTransform = () => {
        if(rolling) return ''; 
        switch(value) {
            case 1: return 'rotateX(0deg) rotateY(0deg)';
            case 6: return 'rotateX(180deg) rotateY(0deg)';
            case 3: return 'rotateX(0deg) rotateY(-90deg)';
            case 4: return 'rotateX(0deg) rotateY(90deg)';
            case 2: return 'rotateX(-90deg) rotateY(0deg)';
            case 5: return 'rotateX(90deg) rotateY(0deg)';
            default: return 'rotateX(0deg) rotateY(0deg)';
        }
    };

    return (
        <div 
            className={`dice-scene w-20 h-20 perspective-1000 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:scale-110'}`}
            onClick={disabled ? undefined : onClick}
        >
             <div 
                className={`dice-cube w-full h-full relative transform-style-3d ${rolling ? 'animate-spin-3d' : ''}`}
                style={{ transform: !rolling ? getTransform() : undefined, transformOrigin: 'center center 40px' }}
            >
                {/* Face 1 (Front) */}
                <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-center items-center shadow-inner translate-z-10">
                    <span className="w-4 h-4 bg-red-500 rounded-full shadow-sm"></span>
                </div>

                 {/* Face 6 (Back) */}
                 <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-between p-3 rotate-y-180 translate-z-10">
                    <div className="flex flex-col justify-between">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                    <div className="flex flex-col justify-between">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                </div>

                {/* Face 3 (Right) */}
                <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-between p-3 rotate-y-90 translate-z-10 bg-gradient-to-br from-indigo-50 to-white">
                     <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm self-end"></span>
                     <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm self-center"></span>
                     <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm self-start"></span>
                </div>
                
                 {/* Face 4 (Left) */}
                 <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-between p-3 -rotate-y-90 translate-z-10">
                     <div className="flex flex-col justify-between">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                    <div className="flex flex-col justify-between">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                </div>

                {/* Face 2 (Top) */}
                <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-between p-4 rotate-x-90 translate-z-10">
                    <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm self-end"></span>
                    <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm self-start"></span>
                </div>

                {/* Face 5 (Bottom) */}
                <div className="dice-face absolute w-full h-full bg-white border-2 border-slate-300 rounded-xl flex justify-between p-3 -rotate-x-90 translate-z-10">
                     <div className="flex flex-col justify-between">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                     <div className="flex justify-center items-center w-full absolute inset-0">
                        <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                     </div>
                    <div className="flex flex-col justify-between ml-auto">
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                         <span className="w-3.5 h-3.5 bg-black rounded-full shadow-sm"></span>
                    </div>
                </div>

             </div>
        </div>
    );
};

export default Dice;
