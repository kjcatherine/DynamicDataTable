import { LightningElement, api, track } from 'lwc';
export default class DynamicDataTable extends LightningElement {
    @track columns = []; // Table columns
    @track tableData = []; // Data to display in table
    @track selectedRowKeys = []; // Preselected row keys
    @track sumFieldLabel = ''; // Label for the sum field
    @track objectLabel = ''; // Label for the object
    @track draftValues = []; // For inline edit draft values

    fieldLabelMap = {}; // Map to store API names and their labels

    _records = []; // Internal storage for records
    _selectedRecords = []; // Internal storage for selected records

    _sumFieldName = ''; // Internal storage for sumFieldName
    _objectApiName = ''; // Internal storage for objectApiName

    _sum = '0'; // Internal storage for the sum value (as string)

    // Getter/Setter for sum to pass the value back to the Flow
    @api
    get sum() {
        return this._sum;
    }

    set sum(value) {
        this._sum = value;
        console.log(`Sum value set: ${this._sum}`); // Log the sum when it's set
    }

    // Getter and Setter for sumFieldName to ensure reactivity
    @api
    set sumFieldName(value) {
        this._sumFieldName = value;
        console.log('sumFieldName is set:', this._sumFieldName); // Debugging output
        this.setSumFieldLabel(); // Set the label whenever sumFieldName changes
    }

    get sumFieldName() {
        return this._sumFieldName;
    }

    // Getter and Setter for objectApiName to ensure reactivity
    @api
    set objectApiName(value) {
        this._objectApiName = value;
        console.log('objectApiName is set:', this._objectApiName); // Debugging output
        this.setObjectLabel(); // Set the label whenever objectApiName changes
    }

    get objectApiName() {
        return this._objectApiName;
    }

    // Handle the record input as a string (from Flow)
    @api
    set records(value) {
        try {
            this._records = JSON.parse(value); // Parse JSON string
            this.processData(); // Process data for the table
        } catch (error) {
            console.error('Error parsing records:', error);
        }
    }

    get records() {
        return JSON.stringify(this._records || []);
    }

    // Process the records and populate the table
    processData() {
        if (this._records && this._records.length > 0) {
            const fields = Object.keys(this._records[0]).filter(field => !field.toLowerCase().includes('id')).reverse();

            //const fields = Object.keys(this._records[0]).filter(field => field !== 'Id' && field !== 'Record ID').reverse(); // Exclude Id from columns
            console.log('Fields:', fields); // Log the fields

            this.columns = this.createColumns(fields); // Create columns dynamically
            this.tableData = this._records.map(record => ({
                ...record,
                key: record.Id // Keep track of row ID for selection
            }));

            // Preselect all rows by default on initial load
            this._selectedRecords = [...this.tableData]; // Select all rows by default
            this.selectedRowKeys = this.tableData.map(record => record.key); // Get selected row keys (using Id)

            this.calculateSum(); // Calculate sum on initial load

            this.updateSelectedRecords(); // Trigger flow to update with the selected records
        }
    }

    // Set the label for the sumFieldName based on its API name
    setSumFieldLabel() {
        if (this._sumFieldName) {
            console.log('Setting sumFieldLabel for:', this._sumFieldName);
            // Strip the API name to make it more user-friendly
         
            let strippedSumField = this._sumFieldName.replace(/^cc_dynamicTable__/, '').replace(/__c$/, '').replace(/_/g, ' ');
            
            console.log('Stripped Sum Field:', strippedSumField);

            // Try to find a matching label
            this.sumFieldLabel = Object.values(this.fieldLabelMap).find(label => label.toLowerCase().includes(strippedSumField.toLowerCase())) || this._sumFieldName;
            console.log('Final Sum Field Label:', this.sumFieldLabel);
            
            // Trigger sum calculation once the sum field label is set
            this.calculateSum();
        } else {
            console.warn('sumFieldName is not set yet.');
        }
    }

    setObjectLabel(){
        if (this._objectApiName) {
            // Strip the API name to make it more user-friendly
            let strippedObject = this._objectApiName.replace(/^cc_dynamicTable__/, '').replace(/__c$/, '').replace(/_/g, ' ');     
            console.log('Stripped object name:', strippedObject);
            this.objectLabel = strippedObject;
        } else {
            console.warn('objectApiName is not set yet.');
        }
    }

    // Create columns dynamically based on field names (already labeled)
    createColumns(fields) {
        return fields.map((field, index) => {
            const label = this.formatLabel(field);
            this.fieldLabelMap[field] = label; // Store label in the map

            // Set columns as editable if they contain 'name' and are the first column,
            // or if they contain 'amount' (anywhere in the column).
            let isEditable = false;

            if ((field.toLowerCase().includes('name') && index === 0) || field.toLowerCase().includes('amount')) {
                isEditable = true; // Make editable if 'name' is in the first column or the field contains 'amount'
            }

            return {
                label: label, // Use the formatted label
                fieldName: field,
                type: this.getFieldType(field),
                editable: isEditable // Conditionally make the field editable
            };
        });
    }

    // Helper to format the field labels (if needed)
    formatLabel(fieldApiName) {
        return fieldApiName.replace(/__c$/, '').replace(/_/g, ' '); 
    }

    // Determine the field type for the datatable (e.g., currency, date, text)
    getFieldType(fieldLabel) {
        if (fieldLabel.toLowerCase().includes('amount')) return 'currency';
        if (fieldLabel.toLowerCase().includes('date')) return 'date';
        return 'text'; // Default to text for all other fields
    }

    // Handle row selection changes
    handleRowSelection(event) {
        this._selectedRecords = event.detail.selectedRows; // Update selected records based on user input
        this.selectedRowKeys = event.detail.selectedRows.map(row => row.key); // Update selected row keys (use Id as key)
        this.calculateSum(); // Recalculate sum based on selected rows
        this.updateSelectedRecords(); // Notify the flow about selection change
    }

    // Handle inline editing save
    handleSave(event) {
        const updatedFields = event.detail.draftValues;
        console.log('Inline edit saved:', updatedFields);

        // Find and update the records in tableData
        updatedFields.forEach(updatedField => {
            const recordIndex = this.tableData.findIndex(record => record.key === updatedField.Id || record.Id === updatedField.Id);
            if (recordIndex !== -1) {
                // Merge the new values with the existing record
                this.tableData[recordIndex] = { ...this.tableData[recordIndex], ...updatedField };
                console.log(`Record updated: ${JSON.stringify(this.tableData[recordIndex])}`);
            }
        });

        // Clear the draft values after saving
        this.draftValues = [];

        // Update the sum in case the editable field was part of the sum calculation
        this.calculateSum();
    }

// Calculate the sum for the specified field and pass it to the Flow as a string
calculateSum() {
    if (this.sumFieldLabel && this._selectedRecords.length > 0) {
        // Find the field that matches the sumFieldLabel in the fieldLabelMap
        const fieldToSum = Object.keys(this.fieldLabelMap).find(apiName => this.fieldLabelMap[apiName] === this.sumFieldLabel);

        if (fieldToSum) {
            // Sum the values from the selected rows for the identified field
            const calculatedSum = this._selectedRecords.reduce((total, row) => {
                let value = parseFloat(row[fieldToSum]) || 0; // Get the value for the correct field
                return total + value; // Accumulate the sum
            }, 0);

            // Round the calculated sum to two decimal places
            const roundedSum = Math.round(calculatedSum * 100) / 100;
            
            console.log(`Sum for ${this.sumFieldLabel}:`, roundedSum); // Log the calculated sum

            // Convert the sum to a string and pass it to the Flow
            this.sum = roundedSum.toFixed(2); // Ensure two decimal places

            // Log to ensure sum is getting passed to the property
            console.log(`Sum passed to Flow: ${this.sum}`);
        } else {
            console.warn('No matching field found for the sumFieldLabel:', this.sumFieldLabel);
            this.sum = '0'; // Reset sum if no matching field is found
        }
    } else {
        console.warn('No sumFieldLabel provided or no rows selected.');
        this.sum = '0'; // Reset sum if no label or selected rows
    }
}

    // Notify the Flow about the selected records
    updateSelectedRecords() {
        this.dispatchEvent(new CustomEvent('selectionchange', {
            detail: {
                selectedRecords: JSON.stringify(this._selectedRecords) // Send selected records to the Flow
            }
        }));
    }

    @api
    set selectedRecords(value) {
        try {
            this._selectedRecords = JSON.parse(value); // Set selected records
            this.selectedRowKeys = this._selectedRecords.map(row => row.key); // Set selected row keys based on the selected records
            this.calculateSum(); // Recalculate sum based on selected records
        } catch (error) {
            console.error('Error parsing selected records:', error);
        }
    }

    get selectedRecords() {
        return JSON.stringify(this._selectedRecords); // Return selected records as JSON string
    }
}


