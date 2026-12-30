import { useContext } from "react";
import { Context } from "../utils/Context";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./ui/select";

const AgencyFormSelect = ({ value, onChange }) => {
    const { isSuperAdmin, agencies } = useContext(Context);
    if (!isSuperAdmin) return null;

    return (
        <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">
                Agency *
            </label>
            <Select
                value={value ? String(value) : ""}
                onValueChange={(val) => onChange(val)}
            >
                <SelectTrigger className="w-full h-9">
                    <SelectValue placeholder="Select agency" />
                </SelectTrigger>
                <SelectContent>
                    {agencies.map((a) => (
                        <SelectItem
                            key={a.Agency_ID}
                            value={String(a.Agency_ID)}
                        >
                            {a.Agency_Name} (ID: {a.Agency_ID})
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
};

export default AgencyFormSelect;
