import { useContext } from "react";
import { User, Menu, Sun, Moon, Building2 } from "lucide-react";
import { Context } from "../utils/Context";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./ui/select";

const Header = ({ isSidebarExpanded, setIsSidebarExpanded }) => {
    const {
        user,
        agency,
        agencies,
        isSuperAdmin,
        selectedAgencyId,
        setSelectedAgencyId,
        darkMode,
        setDarkMode,
    } = useContext(Context);
    return (
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur-md top-0 z-10 flex items-center justify-between px-4 sm:px-6 transition-all duration-300 relative">
            <div className="flex items-center gap-4">
                <button
                    onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
                    className="p-2 rounded-lg hover:bg-accent transition-colors lg:hidden"
                >
                    <Menu size={20} />
                </button>
            </div>

            <div className="absolute left-1/2 -translate-x-1/2 hidden md:block">
                {isSuperAdmin ? (
                    <div className="flex items-center gap-2">
                        <Building2 size={16} className="text-primary shrink-0" />
                        <Select
                            value={String(selectedAgencyId)}
                            onValueChange={(val) => setSelectedAgencyId(val)}
                        >
                            <SelectTrigger className="w-[260px] h-9 rounded-xl bg-card border-border font-semibold text-sm">
                                <SelectValue placeholder="All Agencies" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Agencies</SelectItem>
                                {agencies.map((a) => (
                                    <SelectItem
                                        key={a.Agency_ID}
                                        value={String(a.Agency_ID)}
                                    >
                                        {a.Agency_Name}
                                        {!a.IsActive ? " (Inactive)" : ""}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                ) : (
                    <h1 className="text-xl font-black tracking-widest bg-clip-text text-transparent bg-linear-to-r from-primary/80 to-indigo-600 uppercase drop-shadow-sm">
                        {agency?.Agency_Name}
                    </h1>
                )}
            </div>

            <div className="flex items-center gap-3">
                <button
                    onClick={() => setDarkMode(!darkMode)}
                    className="p-2.5 bg-card rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent border border-transparent hover:border-border transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center"
                    aria-label="Toggle Theme"
                >
                    {darkMode ? (
                        <Sun size={18} className="text-yellow-500" />
                    ) : (
                        <Moon size={18} className="text-indigo-600" />
                    )}
                </button>
                <button className="flex bg-card items-center gap-3 p-1.5 rounded-2xl hover:bg-accent transition-all pl-1.5 pr-4 border border-transparent hover:border-border shadow-sm hover:shadow-md">
                    <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-primary to-indigo-600 flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20">
                        <User size={20} />
                    </div>
                    <div className="hidden md:block text-left">
                        <p className="text-sm font-bold leading-none bg-clip-text text-transparent bg-linear-to-r from-primary to-indigo-600">
                            {user.User_Name}
                        </p>
                        <p className="text-[10px] tracking-wider font-black text-muted-foreground mt-1 leading-none">
                            {user.User_LoginID}
                        </p>
                    </div>
                </button>
            </div>
        </header>
    );
};

export default Header;
